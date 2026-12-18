// Destination in: pages/api/orders/mine.js
//
// The signed-in customer's own order requests. The query is filtered by the user id taken
// from the login token, never from the request, so nobody can read another person's orders.
// Private fields (your note, the idempotency key, the user id) are not sent.
import { getToken } from 'next-auth/jwt';
import Order from '../../../models/Order';
import db from '../../../utils/db';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  const token = await getToken({ req });
  if (!token?._id) return res.status(401).json({ message: 'Please sign in.' });

  await db.connect();
  const orders = await Order.find({ user: token._id })
    .sort({ createdAt: -1, _id: -1 })
    .limit(50)
    .select('-adminNote -idempotencyKey -user')
    .lean();

  res.setHeader('Cache-Control', 'private, no-store');
  res.json(orders);
}