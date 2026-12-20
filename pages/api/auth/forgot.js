// Destination in: pages/api/auth/forgot.js  (new file)
//
// "I forgot my password". Always answers the same way so it can't reveal which emails exist.
import User from '../../../models/User';
import db from '../../../utils/db';
import { checkLimit, rateLimit } from '../../../utils/rateLimit';
import { issueToken } from '../../../utils/tokens';
import { sendEmail, resetEmailMessage } from '../../../utils/email';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC = {
  message: 'If an account exists for this email, we have sent a link to reset the password. Please check your inbox and spam folder.',
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  if (await rateLimit(req, res, 'forgot', { limit: 10, windowSec: 3600 })) return;

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return res.status(422).json({ message: 'Please enter a valid email address.' });
  }

  const perEmail = await checkLimit('forgot-email', email, { limit: 3, windowSec: 3600 });
  if (!perEmail.success) return res.json(GENERIC);

  await db.connect();
  // exact match first, then case-insensitive for older accounts saved with capital letters
  const user =
    (await User.findOne({ email }).select('_id name email')) ||
    (await User.findOne({ email }).collation({ locale: 'en', strength: 2 }).select('_id name email'));
  if (user) {
    const token = await issueToken(user._id, 'reset');
    await sendEmail({ to: user.email, ...resetEmailMessage(user.name, token) });
  }
  return res.json(GENERIC);
}