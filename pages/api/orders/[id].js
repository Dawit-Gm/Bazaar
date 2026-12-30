// Destination in : pages/api/orders/[id].js  (replaces the whole file)
//
// What a CUSTOMER may do with their own order request:
//   PUT { "action": "accept" }  quoted  -> confirmed   (they accept the delivery price)
//   PUT { "action": "cancel" }  pending or quoted -> cancelled, reserved stock returned
// After you confirm, only you can change the order (the customer phones you).
// Ownership is part of every database filter (user: token._id), so an order id that belongs
// to someone else simply matches nothing.
import { getToken } from 'next-auth/jwt';
import mongoose from 'mongoose';
import Order from '../../../models/Order';
import Product from '../../../models/Product';
import db from '../../../utils/db';
import { rateLimit } from '../../../utils/rateLimit';
import { notifyOrderEvent } from '../../../utils/notify';

const fail = (status, message) => Object.assign(new Error(message), { status });
const CHANGED = 'This order can no longer be changed here. Please call us.';

const publicOrder = (doc) => {
  const o = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete o.adminNote;
  delete o.idempotencyKey;
  delete o.user;
  return o;
};

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    res.setHeader('Allow', 'PUT');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  const token = await getToken({ req });
  if (!token?._id) return res.status(401).json({ message: 'Please sign in.' });
  if (await rateLimit(req, res, 'order-self', { limit: 30, windowSec: 3600 })) return;

  const { id } = req.query;
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  const action = req.body?.action;
  if (action !== 'accept' && action !== 'cancel') {
    return res.status(422).json({ message: 'Invalid action' });
  }

  await db.connect();
  try {
    if (action === 'accept') {
      const order = await Order.findOneAndUpdate(
        { _id: id, user: token._id, status: 'quoted', shippingPrice: { $ne: null } },
        { $set: { status: 'confirmed' } },
        { returnDocument: 'after' }
      );
      if (!order) throw fail(409, CHANGED);
      await notifyOrderEvent(order, '✅ Customer ACCEPTED the price:');
      return res.json(publicOrder(order));
    }

    // action === 'cancel': mark the order AND return the reserved stock, or neither
    const session = await mongoose.startSession();
    try {
      let cancelled;
      await session.withTransaction(async () => {
        cancelled = await Order.findOneAndUpdate(
          // after a deposit was paid the customer must phone us (refund / change is handled by you)
          { _id: id, user: token._id, status: { $in: ['pending', 'quoted'] }, depositPaidAt: null },
          { $set: { status: 'cancelled' } },
          { returnDocument: 'after', session }
        );
        if (!cancelled) throw fail(409, CHANGED);
        for (const it of cancelled.items) {
          const back = it.reserved ?? it.quantity; // back-ordered units were never taken from stock
          if (back > 0) await Product.updateOne({ _id: it.product }, { $inc: { countInStock: back } }, { session });
        }
      });
      await notifyOrderEvent(cancelled, '❌ Customer CANCELLED:');
      return res.json(publicOrder(cancelled));
    } finally {
      await session.endSession();
    }
  } catch (err) {
    if (err?.status) return res.status(err.status).json({ message: err.message });
    console.error('customer order update failed', err);
    return res.status(500).json({ message: 'Could not update the order.' });
  }
}