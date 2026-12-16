{/*import { getSession } from 'next-auth/react';
import User from '../../../../models/User';
import db from '../../../../utils/db';

const handler = async (req, res) => {
  const session = await getSession({ req });
  if (!session || !session.user.isAdmin) {
    return res.status(401).send('admin signin required');
  }
  await db.connect();
  const users = await User.find({});
  await db.disconnect();
  res.send(users);
};

export default handler;*/}


import User from '../../../../models/User';
import db from '../../../../utils/db';
import { requireAdmin } from '../../../../utils/requireAdmin';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ message: 'Method not allowed' });
  if (!(await requireAdmin(req, res))) return;
  await db.connect();
  const users = await User.find({})
    .select('name email isAdmin createdAt') // never send `password`
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  res.json(users);
}