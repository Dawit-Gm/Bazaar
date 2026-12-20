// Destination in: pages/api/auth/update.js  (replaces the whole file)
//
// Profile update. Changing the email or the password needs the CURRENT password, so a
// stolen or left-open session cannot take over the account. Accounts created through Google
// or Facebook have no password of their own, so they can only change their name.
import bcryptjs from 'bcryptjs';
import { getToken } from 'next-auth/jwt';
import User from '../../../models/User';
import db from '../../../utils/db';
import { rateLimit } from '../../../utils/rateLimit';
import { issueToken } from '../../../utils/tokens';
import { sendEmail, verifyEmailMessage } from '../../../utils/email';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    res.setHeader('Allow', 'PUT');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const token = await getToken({ req });
  if (!token?._id) return res.status(401).json({ message: 'Please sign in.' });

  // 10 saves per hour per account (this also limits guesses at the current password)
  if (await rateLimit(req, res, 'profile', { limit: 10, windowSec: 3600 }, String(token._id))) return;

  const body = req.body ?? {};
  const name = str(body.name, 80).replace(/\s+/g, ' ');
  const email = str(body.email, 254).toLowerCase();
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.password === 'string' ? body.password : '';

  if (!name) return res.status(422).json({ message: 'Please enter your name.' });
  if (!EMAIL_RE.test(email)) return res.status(422).json({ message: 'Please enter a valid email address.' });
  if (newPassword && (newPassword.length < 8 || Buffer.byteLength(newPassword) > 72)) {
    return res.status(422).json({ message: 'New password must be 8 to 72 characters.' });
  }

  await db.connect();
  const user = await User.findById(token._id);
  if (!user) return res.status(404).json({ message: 'Account not found.' });

  const emailChanged = email !== String(user.email).toLowerCase();
  const sensitive = emailChanged || Boolean(newPassword);

  if (sensitive) {
    if (token.provider) {
      return res
        .status(400)
        .json({ message: 'Accounts that sign in with Google or Facebook can only change their name here.' });
    }
    if (!currentPassword || !(await bcryptjs.compare(currentPassword, user.password))) {
      return res.status(403).json({ message: 'Your current password is incorrect.' });
    }
  }

  if (emailChanged) {
    const taken = await User.exists({ email, _id: { $ne: user._id } });
    if (taken) return res.status(409).json({ message: 'That email is already used by another account.' });
  }

  user.name = name;
  user.email = email; // also tidies older accounts that were saved with capital letters
  // A new address has not been proven yet: it must be confirmed again (the current login stays valid)
  if (emailChanged) user.emailVerified = null;
  if (newPassword) user.password = await bcryptjs.hash(newPassword, 10);

  try {
    await user.save();
  } catch (err) {
    if (err?.code === 11000) return res.status(409).json({ message: 'That email is already used by another account.' });
    console.error('profile update failed', err);
    return res.status(500).json({ message: 'Could not update your profile.' });
  }

  let verificationSent = false;
  if (emailChanged) {
    const verifyToken = await issueToken(user._id, 'verify');
    verificationSent = await sendEmail({ to: user.email, ...verifyEmailMessage(user.name, verifyToken) });
  }
  return res.json({ message: 'User updated', emailChanged, verificationSent });
}