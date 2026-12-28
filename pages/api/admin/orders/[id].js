// Destination in: pages/api/admin/orders/[id].js  (replaces the whole file)
// Admin-only. Lets you move an order through its life and quote the delivery fee:
//   PUT { "status": "quoted", "shippingPrice": 250, "deliveryProvider": "Ride taxi", "adminNote": "...",
//         "depositAmount": 5000, "shopMessage": "Ready in 3 days. Pay to ..." }   // deposit: bulk (ADVANCE) orders only
//   PUT { "action": "depositPaid" }   // money received  ("depositUnpaid" undoes it before dispatch)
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

  const { status, shippingPrice, deliveryProvider, adminNote, depositAmount, shopMessage, action } = req.body ?? {};

  // Deposit received / not received (does not change the status)
  if (action === 'depositPaid' || action === 'depositUnpaid') {
    const paid = action === 'depositPaid';
    const filter = paid
      ? { _id: id, paymentMethod: 'ADVANCE', status: { $in: ['quoted', 'confirmed'] }, depositAmount: { $gt: 0 }, depositPaidAt: null }
      : { _id: id, paymentMethod: 'ADVANCE', status: { $in: ['quoted', 'confirmed'] }, depositPaidAt: { $ne: null } };
    const updated = await Order.findOneAndUpdate(
      filter,
      paid ? { $set: { depositPaidAt: new Date() } } : { $unset: { depositPaidAt: 1 } },
      { returnDocument: 'after' }
    );
    if (!updated) {
      return res.status(409).json({
        message: paid
          ? 'Cannot mark it received: this must be a bulk order that is quoted or confirmed, with a deposit amount, not yet marked as paid.'
          : 'Cannot undo: the deposit is not marked as received, or the goods are already on the way.',
      });
    }
    return res.json(updated);
  }

  if (typeof status !== 'string' || !(status in TRANSITIONS)) {
    return res.status(422).json({ message: 'Invalid status' });
  }

  const order = await Order.findById(id).lean();
  if (!order) return res.status(404).json({ message: 'Order not found' });
  if (!TRANSITIONS[order.status].includes(status)) {
    return res.status(409).json({ message: `Cannot change an order from "${order.status}" to "${status}"` });
  }

  // Goods of a bulk order leave only after the advance payment arrived
  if (status === 'dispatched' && order.paymentMethod === 'ADVANCE' && !order.depositPaidAt) {
    return res.status(409).json({ message: 'The deposit is not marked as received yet. Mark it received first.' });
  }

  const update = { status };
  if (typeof shopMessage === 'string') update.shopMessage = shopMessage.trim().slice(0, 300);
  if (typeof adminNote === 'string') update.adminNote = adminNote.trim().slice(0, 500);
  if (typeof deliveryProvider === 'string') update.deliveryProvider = deliveryProvider.trim().slice(0, 80);

  if (status === 'quoted') {
    const fee = Number(shippingPrice);
    if (shippingPrice === '' || shippingPrice == null || !Number.isFinite(fee) || fee < 0 || fee > 100000) {
      return res.status(422).json({ message: 'Enter the delivery price in ETB (0 for free delivery).' });
    }
    if (order.depositPaidAt) {
      return res.status(409).json({ message: 'The deposit was already received, so the price cannot be changed. Undo the deposit first.' });
    }
    update.shippingPrice = fee;
    update.totalPrice = (toSantim(order.itemsPrice) + toSantim(fee)) / 100;
    update.quotedAt = new Date();
    if (order.paymentMethod === 'ADVANCE') {
      const dep = Number(depositAmount);
      if (depositAmount === '' || depositAmount == null || !Number.isFinite(dep) || dep <= 0 || toSantim(dep) > toSantim(update.totalPrice)) {
        return res.status(422).json({ message: 'Enter the advance payment in ETB: more than 0 and not more than the total.' });
      }
      update.depositAmount = dep;
    }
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
          const back = it.reserved ?? it.quantity; // back-ordered units were never taken from stock
          if (back > 0) await Product.updateOne({ _id: it.product }, { $inc: { countInStock: back } }, { session });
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