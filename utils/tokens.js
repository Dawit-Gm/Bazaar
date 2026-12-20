// Destination in: utils/tokens.js  (new file)
import crypto from 'crypto';
import Token from '../models/Token';

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// How long each link works
const TTL_MS = {
  verify: 24 * 60 * 60 * 1000, // 24 hours
  reset: 60 * 60 * 1000, // 1 hour
};

// Creates a link token for a user and returns the RAW token (to put in the email).
// Only one live token per user and type: asking again invalidates the previous email.
export async function issueToken(userId, type) {
  await Token.deleteMany({ user: userId, type });
  const raw = crypto.randomBytes(32).toString('hex');
  await Token.create({
    user: userId,
    type,
    tokenHash: sha256(raw),
    expiresAt: new Date(Date.now() + TTL_MS[type]),
  });
  return raw;
}

// Single use: deleting the row IS the claim, so two clicks at once can't both succeed.
// Returns the user id, or null if the token is unknown, used, expired or the wrong type.
export async function consumeToken(raw, type) {
  if (typeof raw !== 'string' || !/^[a-f0-9]{64}$/.test(raw)) return null;
  const doc = await Token.findOneAndDelete({
    tokenHash: sha256(raw),
    type,
    expiresAt: { $gt: new Date() },
  });
  return doc ? doc.user : null;
}