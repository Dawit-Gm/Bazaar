// Destination in : pages/api/admin/cloudinary-sign.js  (replaces the whole file)
//
// Signs a direct browser -> Cloudinary image upload. Besides the timestamp, the signature now
// also fixes the destination folder and the allowed file types, so even a stolen signature can
// only upload JPG / PNG / WebP images into the "bazaar" folder, and it expires after a few minutes.
import { requireAdmin } from '../../../utils/requireAdmin';
const cloudinary = require('cloudinary').v2;

const FOLDER = 'bazaar';
const ALLOWED_FORMATS = 'jpg,jpeg,png,webp';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).send({ message: 'Method not allowed' });
  }
  if (!(await requireAdmin(req, res))) return;

  const timestamp = Math.round(new Date().getTime() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { allowed_formats: ALLOWED_FORMATS, folder: FOLDER, timestamp },
    process.env.CLOUDINARY_SECRET
  );
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ signature, timestamp, folder: FOLDER, allowed_formats: ALLOWED_FORMATS });
}