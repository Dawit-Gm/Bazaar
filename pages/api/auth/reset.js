// Destination in: pages/api/auth/reset.js  (new file)
import bcryptjs from 'bcryptjs';
import Token from '../../../models/Token';
import User from '../../../models/User';
import db from '../../../utils/db';
import { rateLimit } from '../../../utils/rateLimit';
import { consumeToken } from '../../../utils/tokens';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  if (await rateLimit(req, res, 'reset', { limit: 20, windowSec: 3600 })) return;

  const { token, password } = req.body ?? {};
  // Check the password BEFORE using up the one-time link, so a typo doesn't waste it
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(422).json({ message: 'Password must be 8 to 72 characters.' });
  }

  await db.connect();
  const userId = await consumeToken(token, 'reset');
  if (!userId) {
    return res.status(400).json({ message: 'This link is invalid or has expired. Please request a new one.' });
  }

  const user = await User.findById(userId);
  if (!user) return res.status(400).json({ message: 'This link is invalid or has expired. Please request a new one.' });

  user.password = await bcryptjs.hash(password, 10);
  // Receiving this email proves the person owns the address
  if (user.emailVerified === null) user.emailVerified = new Date();
  await user.save();
  await Token.deleteMany({ user: userId }); // any other pending links are now useless

  return res.json({ message: 'Password changed. You can now log in.' });
}