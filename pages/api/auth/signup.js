// Destination in: pages/api/auth/signup.js  (replaces the whole file)
import bcryptjs from 'bcryptjs';
import User from '../../../models/User';
import db from '../../../utils/db';
import { rateLimit } from '../../../utils/rateLimit';
import { issueToken } from '../../../utils/tokens';
import { sendEmail, verifyEmailMessage } from '../../../utils/email';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const MAX_PASSWORD_BYTES = 72; // bcrypt ignores everything after 72 bytes

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  // 10 sign-ups per hour per IP. Many customers share one mobile-network IP in Ethiopia,
  // so this is deliberately not tiny.
  if (await rateLimit(req, res, 'signup', { limit: 10, windowSec: 3600 })) return;

  const { name, email, password } = req.body ?? {};
  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
    return res.status(422).json({ message: 'Please fill in your name, email and password.' });
  }

  const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 80);
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanName) return res.status(422).json({ message: 'Please enter your name.' });
  if (cleanEmail.length > 254 || !EMAIL_RE.test(cleanEmail)) {
    return res.status(422).json({ message: 'Please enter a valid email address.' });
  }
  if (password.length < MIN_PASSWORD || Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    return res.status(422).json({ message: `Password must be ${MIN_PASSWORD} to ${MAX_PASSWORD_BYTES} characters.` });
  }

  await db.connect();
  try {
    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: await bcryptjs.hash(password, 10), // async: does not block the server
      isAdmin: false, // never taken from the request
      emailVerified: null, // must click the link in the email before logging in
    });

    // If the email can't be sent the account still exists; the page offers "send again"
    const token = await issueToken(user._id, 'verify');
    const emailSent = await sendEmail({ to: user.email, ...verifyEmailMessage(user.name, token) });

    return res.status(201).json({
      message: 'Created user!',
      _id: user._id,
      name: user.name,
      email: user.email,
      needsVerification: true,
      emailSent,
    });
  } catch (err) {
    if (err?.code === 11000) return res.status(409).json({
        message:
          'An account with this email already exists. If you never confirmed it, use "Resend confirmation email" on the login page, or "Forgot password".',
      });
    console.error('signup failed', err);
    return res.status(500).json({ message: 'Could not create your account. Please try again.' });
  }
}