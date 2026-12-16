import { getToken } from 'next-auth/jwt';
import User from '../models/User';
import db from './db';

export async function requireAdmin(req, res) {
  const token = await getToken({ req });
  if (!token?._id) {
    res.status(401).json({ message: 'Sign in required' });
    return null;
  }
  await db.connect();
  const user = await User.findById(token._id).select('_id email isAdmin').lean();
  if (!user || user.isAdmin !== true) {
    res.status(403).json({ message: 'Admin access required' });
    return null;
  }
  return user;
}