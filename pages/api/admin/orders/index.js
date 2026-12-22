// Destination in your repo: pages/api/admin/orders/index.js
//
// Admin-only list of order requests, newest first, with a count per status for the tabs.
//   GET /api/admin/orders?status=pending&page=1
import Order from '../../../../models/Order';
import '../../../../models/User'; // registers the User model so populate('user') works
import db from '../../../../utils/db';
import { requireAdmin } from '../../../../utils/requireAdmin';

const STATUSES = ['pending', 'quoted', 'confirmed', 'dispatched', 'delivered', 'cancelled'];
const PAGE_SIZE = 20;

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  if (!(await requireAdmin(req, res))) return;

  const status =
    typeof req.query.status === 'string' && STATUSES.includes(req.query.status)
      ? req.query.status
      : null;
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 1000);
  const filter = status ? { status } : {};

  await db.connect();
  const [orders, total, grouped] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .populate('user', 'name email')
      .lean(),
    Order.countDocuments(filter),
    Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);

  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const g of grouped) counts[g._id] = g.n;

  res.json({
    orders,
    page,
    pages: Math.max(Math.ceil(total / PAGE_SIZE), 1),
    total,
    counts,
  });
}