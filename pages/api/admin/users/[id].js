{/*import User from '../../../../models/User';
import db from '../../../../utils/db';
import { getToken } from 'next-auth/jwt';

const handler = async (req, res) => {
  const user = await getToken({ req });
  if (!user || !user.isAdmin) {
    return res.status(401).send('admin signin required');
  }

  if (req.method === 'DELETE') {
    return deleteHandler(req, res);
  } else {
    return res.status(400).send({ message: 'Method not allowed' });
  }
};

const deleteHandler = async (req, res) => {
  await db.connect();
  const user = await User.findById(req.query.id);
  if (user) {
    if (user.email === 'admin@example.com') {
      return res.status(400).send({ message: 'Can not delete admin' });
    }
    await user.remove();
    await db.disconnect();
    res.send({ message: 'User Deleted' });
  } else {
    await db.disconnect();
    res.status(404).send({ message: 'User Not Found' });
  }
};

export default handler;*/}

import mongoose from 'mongoose';
import User from '../../../../models/User';
import db from '../../../../utils/db';
import { requireAdmin } from '../../../../utils/requireAdmin';

export default async function handler(req, res) {
  if (req.method !== 'DELETE') return res.status(405).json({ message: 'Method not allowed' });
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const { id } = req.query;
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  if (id === String(admin._id)) return res.status(400).json({ message: 'You cannot delete your own account' });

  const target = await User.findById(id).select('isAdmin').lean();
  if (!target) return res.status(404).json({ message: 'User not found' });
  if (target.isAdmin) return res.status(400).json({ message: 'Remove admin rights before deleting an admin' });

  await User.deleteOne({ _id: id }); // Document#remove() no longer exists in Mongoose 7
  res.json({ message: 'User deleted' });
}
