// Destination in: pages/api/admin/users/[id].js  (replaces the whole file)
import mongoose from 'mongoose';
import User from '../../../../models/User';
import db from '../../../../utils/db';
import { requireAdmin } from '../../../../utils/requireAdmin';

// Never send `password`. emailVerified: Date = confirmed, null = waiting for the link,
// missing = older account (treated as confirmed).
const PUBLIC_FIELDS = 'name email isAdmin emailVerified createdAt';

function toPublic(u) {
  return {
    _id: String(u._id),
    name: u.name,
    email: u.email,
    isAdmin: u.isAdmin === true,
    emailVerified: u.emailVerified === null ? 'pending' : 'confirmed',
    createdAt: u.createdAt,
  };
}

export default async function handler(req, res) {
  if (!['GET', 'PUT', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'GET, PUT, DELETE');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const { id } = req.query;
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  const isSelf = id === String(admin._id);

  if (req.method === 'GET') {
    const user = await User.findById(id).select(PUBLIC_FIELDS).lean();
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json({ ...toPublic(user), isSelf });
  }

  if (req.method === 'PUT') {
    const body = req.body || {};
    const update = {};

    if (body.name !== undefined) {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ message: 'Name must be 2 to 80 characters' });
      }
      update.name = name;
    }

    if (body.isAdmin !== undefined) {
      if (typeof body.isAdmin !== 'boolean') {
        return res.status(400).json({ message: 'isAdmin must be true or false' });
      }
      // Stops the last admin from locking everyone out of the admin area.
      if (isSelf && body.isAdmin === false) {
        return res.status(400).json({ message: 'You cannot remove your own admin rights. Ask another admin to do it.' });
      }
      update.isAdmin = body.isAdmin;
    }

    // One-way action: confirm the address by hand (for example while email sending is not working yet).
    if (body.confirmEmail === true) update.emailVerified = new Date();

    if (Object.keys(update).length === 0) {
      return res.status(400).json({ message: 'Nothing to update' });
    }

    const user = await User.findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true })
      .select(PUBLIC_FIELDS)
      .lean();
    if (!user) return res.status(404).json({ message: 'User not found' });
    return res.json({ message: 'User updated', user: { ...toPublic(user), isSelf } });
  }

  // DELETE
  if (isSelf) return res.status(400).json({ message: 'You cannot delete your own account' });
  const target = await User.findById(id).select('isAdmin').lean();
  if (!target) return res.status(404).json({ message: 'User not found' });
  if (target.isAdmin) return res.status(400).json({ message: 'Remove admin rights before deleting an admin' });

  await User.deleteOne({ _id: id }); // Document#remove() no longer exists in Mongoose 7+
  return res.json({ message: 'User deleted' });
}