// Destination in: pages/api/admin/orders/[id].js
// Admin-only. Lets you move an order through its life and quote the delivery fee:
//   PUT { "status": "quoted", "shippingPrice": 250, "deliveryProvider": "Ride taxi", "adminNote": "..." }
//   PUT { "status": "confirmed" }   // customer said yes
//   PUT { "status": "dispatched" } / { "status": "delivered" }
//   PUT { "status": "cancelled" }   // puts the reserved stock back
import mongoose from 'mongoose';
import Order from '../../../../models/Order';
import Product from '../../../../models/Product';
import db from '../../../../utils/db';
import { requireAdmin } from '../../../../utils/requireAdmin';

const TRANSITIONS = {
  pending: ['quoted', 'cancelled'],
  quoted: ['quoted', 'confirmed', 'cancelled'], // 'quoted' again = change the fee
  confirmed: ['dispatched', 'cancelled'],
  dispatched: ['delivered', 'cancelled'], // cancelled = customer refused at the door
  delivered: [],
  cancelled: [],
};

const toSantim = (etb) => Math.round(Number(etb) * 100);
const fail = (status, message) => Object.assign(new Error(message), { status });

export default async function handler(req, res) {
  if (!(await requireAdmin(req, res))) return;

  const { id } = req.query;
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  await db.connect();

  if (req.method === 'GET') {
    const order = await Order.findById(id).populate('user', 'name email').lean();
    if (!order) return res.status(404).json({ message: 'Order not found' });
    return res.json(order);
  }
  if (req.method !== 'PUT') {
    res.setHeader('Allow', 'GET, PUT');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { status, shippingPrice, deliveryProvider, adminNote } = req.body ?? {};
  if (typeof status !== 'string' || !(status in TRANSITIONS)) {
    return res.status(422).json({ message: 'Invalid status' });
  }

  const order = await Order.findById(id).lean();
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (!TRANSITIONS[order.status].includes(status)) {
    return res.status(409).json({ message: `Cannot change an order from "${order.status}" to "${status}"` });
  }

  const update = { status };
  if (typeof adminNote === 'string') update.adminNote = adminNote.trim().slice(0, 500);
  if (typeof deliveryProvider === 'string') update.deliveryProvider = deliveryProvider.trim().slice(0, 80);

  if (status === 'quoted') {
    const fee = Number(shippingPrice);
    if (shippingPrice === '' || shippingPrice == null || !Number.isFinite(fee) || fee < 0 || fee > 100000) {
      return res.status(422).json({ message: 'Enter the delivery price in ETB (0 for free delivery).' });
    }
    update.shippingPrice = fee;
    update.totalPrice = (toSantim(order.itemsPrice) + toSantim(fee)) / 100;
    update.quotedAt = new Date();
  }

  // The filter includes the status we just read, so two admins clicking at once can't both win.
  const guard = { _id: id, status: order.status };

  try {
    if (status !== 'cancelled') {
      const updated = await Order.findOneAndUpdate(guard, { $set: update }, { returnDocument: 'after' });
      if (!updated) throw fail(409, 'This order was changed by someone else. Reload and try again.');
      return res.json(updated);
    }

    // Cancelling: mark the order AND return the reserved stock, or neither.
    const session = await mongoose.startSession();
    try {
      let cancelled;
      await session.withTransaction(async () => {
        cancelled = await Order.findOneAndUpdate(guard, { $set: update }, { returnDocument: 'after', session });
        if (!cancelled) throw fail(409, 'This order was changed by someone else. Reload and try again.');
        for (const it of cancelled.items) {
          await Product.updateOne({ _id: it.product }, { $inc: { countInStock: it.quantity } }, { session });
        }
      });
      return res.json(cancelled);
    } finally {
      await session.endSession();
    }
  } catch (err) {
    if (err?.status) return res.status(err.status).json({ message: err.message });
    console.error('order update failed', err);
    return res.status(500).json({ message: 'Could not update the order.' });
  }
}