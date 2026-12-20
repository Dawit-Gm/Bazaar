// Destination in: pages/api/auth/verify.js  (new file)
import User from '../../../models/User';
import db from '../../../utils/db';
import { rateLimit } from '../../../utils/rateLimit';
import { consumeToken } from '../../../utils/tokens';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  if (await rateLimit(req, res, 'verify', { limit: 30, windowSec: 3600 })) return;

  await db.connect();
  const userId = await consumeToken(req.body?.token, 'verify');
  if (!userId) {
    return res.status(400).json({ message: 'This link is invalid or has expired. Please request a new one.' });
  }

  await User.updateOne({ _id: userId, emailVerified: null }, { $set: { emailVerified: new Date() } });
  return res.json({ message: 'Email confirmed. You can now log in.' });
}