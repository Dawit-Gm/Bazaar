// Destination in : pages/api/orders/index.js  (replaces the whole file)
//
// "Order request" flow for a store that arranges delivery separately:
//   1. Customer sends { productId, qty } pairs + name + phone (+ optional location).
//   2. The SERVER reads prices from MongoDB and reserves stock atomically.
//   3. No delivery fee is computed here. You check the goods, find a provider, and later
//      quote the fee with PUT /api/admin/orders/[id]. The customer then says yes or no.
// Requires: models/Order.js, utils/rateLimit.js, the Product.price Number migration,
// and MongoDB Atlas (replica set) for transactions.
import { getToken } from 'next-auth/jwt';
import mongoose from 'mongoose';
import Product from '../../../models/Product';
import Order from '../../../models/Order';
import db from '../../../utils/db';
import { rateLimit, checkLimit } from '../../../utils/rateLimit';
import { notifyNewOrder } from '../../../utils/notify';

const MAX_LINES = 20;
// Largest quantity of ONE product in one order (just a safety net, bulk orders are welcome).
// Must match MAX_QTY in pages/cart.js and components/CartDrawer.js.
const MAX_QTY = 10000;
const MAX_OPEN_ORDERS_PER_PHONE = 3;
const OPEN_STATUSES = ['pending', 'quoted', 'confirmed'];
// Ethio Telecom 09xxxxxxxx and Safaricom Ethiopia 07xxxxxxxx; accepts 0 / 251 / +251 prefixes.
const PHONE_RE = /^(?:\+?251|0)?([79]\d{8})$/;

class OrderError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const toSantim = (etb) => Math.round(Number(etb) * 100);
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function parseBody(body) {
  const b = body && typeof body === 'object' ? body : {};

  if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > MAX_LINES) {
    throw new OrderError('Your cart is empty or too large.', 422);
  }
  const lines = new Map(); // productId -> qty (duplicates merged)
  for (const it of b.items) {
    const id = it && typeof it.productId === 'string' ? it.productId : '';
    const qty = Number(it?.qty);
    if (!mongoose.isValidObjectId(id) || !Number.isInteger(qty) || qty < 1) {
      throw new OrderError('Invalid cart item. Please remove it from the cart and add it again.', 422);
    }
    const total = (lines.get(id) || 0) + qty;
    if (total > MAX_QTY) {
      throw new OrderError(`You can order at most ${MAX_QTY} of one item at a time. Please call us for larger orders.`, 422);
    }
    lines.set(id, total);
  }

  const c = b.customer && typeof b.customer === 'object' ? b.customer : {};
  const phoneMatch = PHONE_RE.exec(str(c.phone, 20).replace(/[\s-]/g, ''));
  const customer = {
    name: str(c.name, 80),
    phone: phoneMatch ? `+251${phoneMatch[1]}` : '',
    city: str(c.city, 40), // optional
    address: str(c.address, 200), // optional
    note: str(c.note, 300), // optional
  };
  if (customer.name.length < 2) throw new OrderError('Please enter your name.', 422);
  if (!customer.phone) throw new OrderError('Please enter a valid Ethiopian mobile number.', 422);

  const idempotencyKey = str(b.idempotencyKey, 64);
  if (idempotencyKey.length < 16) throw new OrderError('Missing idempotency key.', 422);

  return { lines, customer, idempotencyKey };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  // 1. Must be signed in (cheap, effective barrier against anonymous spam).
  const token = await getToken({ req });
  if (!token?._id) return res.status(401).json({ message: 'Please sign in to place an order.' });

  // 2. Rate limits: per IP and per account.
  if (await rateLimit(req, res, 'order-ip', { limit: 20, windowSec: 3600 })) return;
  const perUser = await checkLimit('order-user', String(token._id), { limit: 5, windowSec: 3600 });
  if (!perUser.success) {
    res.setHeader('Retry-After', String(perUser.retryAfterSec));
    return res.status(429).json({ message: 'Too many orders. Please try again later.' });
  }

  let session;
  try {
    const { lines, customer, idempotencyKey } = parseBody(req.body);
    await db.connect();

    // 3. Same key from the same user -> return the order already created.
    const existing = await Order.findOne({ user: token._id, idempotencyKey }).lean();
    if (existing) {
      return res.status(200).json({ orderId: existing._id, itemsPrice: existing.itemsPrice, status: existing.status });
    }

    // 4. Cap open orders per phone number.
    const open = await Order.countDocuments({
      'customer.phone': customer.phone,
      status: { $in: OPEN_STATUSES },
    });
    if (open >= MAX_OPEN_ORDERS_PER_PHONE) {
      throw new OrderError('You already have open orders. Please wait until they are completed.', 429);
    }

    // 5. Price lookup + atomic stock reservation, all-or-nothing.
    session = await mongoose.startSession();
    let order;
    await session.withTransaction(async () => {
      const ids = [...lines.keys()];
      const products = await Product.find({ _id: { $in: ids } }).session(session);
      if (products.length !== ids.length) throw new OrderError('A product in your cart no longer exists.', 409);

      let itemsSantim = 0;
      const items = [];
      for (const p of products) {
        const qty = lines.get(String(p._id));
        const priceSantim = toSantim(p.price); // authoritative: from the database
        if (!Number.isFinite(priceSantim) || priceSantim < 0) {
          throw new OrderError(`"${p.name}" is not available right now.`, 409);
        }
        // Atomic guard: only decrements if enough stock remains. Two buyers racing
        // for the last unit -> exactly one update matches. Stock is put back if the
        // order is cancelled (see pages/api/admin/orders/[id].js).
        const took = await Product.findOneAndUpdate(
          { _id: p._id, countInStock: { $gte: qty } },
          { $inc: { countInStock: -qty } },
          { returnDocument: 'after', session }
        );
        // Not enough stock is NOT an error: the line is a back order (nothing reserved). You call every
        // customer anyway, so you can say when you will have it.

        itemsSantim += priceSantim * qty;
        items.push({
          product: p._id,
          name: p.name,
          slug: p.slug,
          image: p.image?.[0],
          price: priceSantim / 100,
          quantity: qty,
          reserved: took ? qty : 0,
        });
      }

      // No shipping fee here: delivery is quoted later, after you check the goods.
      [order] = await Order.create(
        [
          {
            user: token._id,
            items,
            customer,
            paymentMethod: 'ARRANGED',
            itemsPrice: itemsSantim / 100,
            shippingPrice: null,
            totalPrice: itemsSantim / 100,
            status: 'pending',
            idempotencyKey,
          },
        ],
        { session }
      );
    });

    // 6. Tell the shop owner on Telegram. This never fails the order: notifyNewOrder swallows
    //    every error and gives up after 4 seconds. It is awaited so Vercel does not freeze
    //    the function before the message is sent.
    await notifyNewOrder(order);
    return res.status(201).json({
      orderId: order._id,
      itemsPrice: order.itemsPrice,
      shippingPrice: null,
      status: order.status,
      backorder: order.items.some((it) => (it.reserved ?? it.quantity) < it.quantity),
      message: 'We received your request. We will call you to confirm the items, the delivery price and the payment.',
    });
  } catch (err) {
    if (err instanceof OrderError) return res.status(err.status).json({ message: err.message });
    if (err?.code === 11000) {
      // Lost a race with our own retry: same idempotency key just created the order.
      const dup = await Order.findOne({ user: token._id, idempotencyKey: str(req.body?.idempotencyKey, 64) }).lean();
      if (dup) return res.status(200).json({ orderId: dup._id, itemsPrice: dup.itemsPrice, status: dup.status });
    }
    console.error('order creation failed', err);
    return res.status(500).json({ message: 'Could not place your order. Please try again.' });
  } finally {
    if (session) await session.endSession();
  }
}