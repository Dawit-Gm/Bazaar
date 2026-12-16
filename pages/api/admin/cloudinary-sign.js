/*const cloudinary = require('cloudinary').v2;

export default function signature(req, res) {
  const timestamp = Math.round(new Date().getTime() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    {
      timestamp: timestamp,
    },
    process.env.CLOUDINARY_SECRET
  );

  res.statusCode = 200;
  res.json({ signature, timestamp });
}
*/
/*import { getToken } from 'next-auth/jwt';
const cloudinary = require('cloudinary').v2;
export default async function handler(req, res) {
 const user = await getToken({ req });
  if (!user || !user.isAdmin) {
    return res.status(401).send('admin signin required');
  }
  
  if (req.method !== 'POST') {
    return res.status(400).send({ message: 'Method not allowed' });
  }
  const timestamp = Math.round(new Date().getTime() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { timestamp },
    process.env.CLOUDINARY_SECRET
  );
  res.status(200).json({ signature, timestamp });
}*/

import { requireAdmin } from '../../../utils/requireAdmin';
const cloudinary = require('cloudinary').v2;

export default async function handler(req, res) {
  if (!(await requireAdmin(req, res))) return;
  if (req.method !== 'POST') {
    return res.status(405).send({ message: 'Method not allowed' });
  }
  const timestamp = Math.round(new Date().getTime() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { timestamp },
    process.env.CLOUDINARY_SECRET
  );
  res.status(200).json({ signature, timestamp });
}