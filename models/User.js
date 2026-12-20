// Destination in: models/User.js  (replaces the whole file)
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    // lowercase + trim: "Abebe@Mail.com" and "abebe@mail.com" are the same account.
    // Run the email migration from the README BEFORE deploying this change.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    password: { type: String, required: true },
    // null  = signed up with email and password, link not clicked yet (cannot log in)
    // Date  = address confirmed (also set for Google / Facebook sign-ups)
    // unset = account created before email verification existed (allowed, treated as confirmed)
    // No schema default on purpose: a default would turn every older account into "null".
    emailVerified: { type: Date },
    isAdmin: { type: Boolean, required: true, default: false },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;