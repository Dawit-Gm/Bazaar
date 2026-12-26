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

  // Read at request time, so a changed value needs no rebuild. (NEXT_PUBLIC_* names are the old ones.)
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY || process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_SECRET || process.env.CLOUDINARY_API_SECRET;
  const missing = [];
  if (!cloudName) missing.push('CLOUDINARY_CLOUD_NAME');
  if (!apiKey) missing.push('CLOUDINARY_API_KEY');
  if (!secret) missing.push('CLOUDINARY_SECRET');
  if (missing.length) {
    console.error('[cloudinary-sign] missing environment variables:', missing.join(', '));
    return res.status(500).json({ message: `Image upload is not configured: set ${missing.join(', ')}` });
  }

  const timestamp = Math.round(new Date().getTime() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { allowed_formats: ALLOWED_FORMATS, folder: FOLDER, timestamp },
    secret
  );
  res.setHeader('Cache-Control', 'no-store');
  // cloudName and apiKey are not secret (the browser sends them to Cloudinary anyway)
  res.status(200).json({
    signature,
    timestamp,
    folder: FOLDER,
    allowed_formats: ALLOWED_FORMATS,
    cloudName,
    apiKey,
  });
}