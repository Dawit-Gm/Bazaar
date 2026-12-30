// Destination in : pages/api/orders/attention.js  (NEW file)
//
// How many of the signed-in customer's orders have a price waiting for their answer (status "quoted").
// Used by the banner in components/OrderAlert.js. Only reads the caller's own orders.
import { getToken } from 'next-auth/jwt';
import Order from '../../../models/Order';
import db from '../../../utils/db';
import { rateLimit } from '../../../utils/rateLimit';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  res.setHeader('Cache-Control', 'no-store');
  const token = await getToken({ req });
  if (!token?._id) return res.status(401).json({ count: 0 });
  if (await rateLimit(req, res, 'order-attention', { limit: 240, windowSec: 3600 })) return;

  await db.connect();
  const count = await Order.countDocuments({ user: token._id, status: 'quoted' });
  return res.json({ count });
}