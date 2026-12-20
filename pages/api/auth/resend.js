// Destination in: pages/api/auth/resend.js  (new file)
//
// "Send me the verification email again". The answer is always the same, whether or not the
// email has an account, so this endpoint can't be used to find out who is registered.
import User from '../../../models/User';
import db from '../../../utils/db';
import { checkLimit, rateLimit } from '../../../utils/rateLimit';
import { issueToken } from '../../../utils/tokens';
import { sendEmail, verifyEmailMessage } from '../../../utils/email';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC = {
  message: 'If this email is waiting for confirmation, we have sent a new link. Please check your inbox and spam folder.',
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  if (await rateLimit(req, res, 'verify-resend', { limit: 10, windowSec: 3600 })) return;

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    return res.status(422).json({ message: 'Please enter a valid email address.' });
  }

  // At most 3 emails per hour to the same address (stops someone flooding a victim's inbox)
  const perEmail = await checkLimit('verify-resend-email', email, { limit: 3, windowSec: 3600 });
  if (!perEmail.success) return res.json(GENERIC);

  await db.connect();
  // In MongoDB a filter of "emailVerified: null" also matches accounts where the field is
  // missing (older accounts), so the check is done here on the loaded document instead.
  const user = await User.findOne({ email }).select('_id name email emailVerified');
  if (user && user.emailVerified === null) {
    const token = await issueToken(user._id, 'verify');
    await sendEmail({ to: user.email, ...verifyEmailMessage(user.name, token) });
  }
  return res.json(GENERIC);
}