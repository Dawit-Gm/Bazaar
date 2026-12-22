// Destination in : pages/api/admin/summary.js  (replaces the whole file)
import { requireAdmin } from '../../../utils/requireAdmin';
import Product from '../../../models/Product';
import User from '../../../models/User';
import Order from '../../../models/Order';
import db from '../../../utils/db';

const STATUSES = ['pending', 'quoted', 'confirmed', 'dispatched', 'delivered', 'cancelled'];

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  if (!(await requireAdmin(req, res))) return;

  await db.connect();

  const [productsCount, usersCount, byStatus, delivered] = await Promise.all([
    Product.countDocuments(),
    User.countDocuments(),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    // money from orders that were actually delivered and paid in cash
    Order.aggregate([
      { $match: { status: 'delivered' } },
      { $group: { _id: null, total: { $sum: '$totalPrice' } } },
    ]),
  ]);

  const orders = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of byStatus) if (row._id in orders) orders[row._id] = row.count;

  res.setHeader('Cache-Control', 'no-store');
  res.json({
    productsCount,
    usersCount,
    orders,
    deliveredSales: delivered[0]?.total ?? 0,
  });
}