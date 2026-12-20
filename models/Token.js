// Destination in: models/Token.js  (new file)
//
// One-time links sent by email (verify your address, reset your password).
// Only a SHA-256 hash of the token is stored, so a database leak does not hand out working links.
// MongoDB deletes expired rows by itself (TTL index on expiresAt).
import mongoose from 'mongoose';

const tokenSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['verify', 'reset'], required: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
});

tokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
tokenSchema.index({ user: 1, type: 1 });

export default mongoose.models.Token || mongoose.model('Token', tokenSchema);