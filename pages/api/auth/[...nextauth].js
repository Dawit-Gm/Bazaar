// Destination in: pages/api/auth/[...nextauth].js  (replaces the whole file)
import bcryptjs from 'bcryptjs';
import crypto from 'crypto';
import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import GoogleProvider from 'next-auth/providers/google';
import FacebookProvider from 'next-auth/providers/facebook';
import User from '../../../models/User';
import db from '../../../utils/db';
import { checkLimit, clientIp } from '../../../utils/rateLimit';

const MAX_AGE = 7 * 24 * 60 * 60; // sign-ins last 7 days (NextAuth's default is 30)

// Compared against when the email is unknown, so "no such account" takes as long as
// "wrong password" and the response time doesn't reveal which emails are registered.
const DUMMY_HASH = bcryptjs.hashSync('not-a-real-password', 10);

const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// New accounts are stored in lowercase. The collation fallback also finds older accounts
// that were saved with capital letters, so nobody is locked out.
async function findByEmail(email) {
  return (
    (await User.findOne({ email })) ||
    (await User.findOne({ email }).collation({ locale: 'en', strength: 2 }))
  );
}

export default NextAuth({
  session: { strategy: 'jwt', maxAge: MAX_AGE },
  jwt: { maxAge: MAX_AGE },
  callbacks: {
    // Social sign-in is only allowed with an email the provider says is verified.
    // Without this, anyone could claim an address that is not theirs.
    async signIn({ account, profile }) {
      if (account?.provider === 'google') {
        return Boolean(profile?.email) && profile.email_verified === true;
      }
      if (account?.provider === 'facebook') {
        return Boolean(profile?.email);
      }
      return true;
    },

    async jwt({ token, user, account, profile, trigger }) {
      // Social login: find or create the user in our database
      if (account && (account.provider === 'google' || account.provider === 'facebook')) {
        await db.connect();
        const email = clean(profile.email, 254).toLowerCase();

        let dbUser = await findByEmail(email);
        if (!dbUser) {
          try {
            dbUser = await User.create({
              name: clean(profile.name, 80) || email.split('@')[0],
              email,
              password: crypto.randomBytes(32).toString('hex'), // random: social users sign in via the provider
              isAdmin: false,
              emailVerified: new Date(), // Google / Facebook already confirmed this address
            });
          } catch (err) {
            if (err?.code !== 11000) throw err;
            dbUser = await findByEmail(email); // two first sign-ins at the same moment
          }
        }

        // An email+password account for this address that was never confirmed may have been
        // created by someone else. The provider just proved this person owns the address,
        // so confirm it and replace the password: whoever registered first is locked out.
        if (dbUser.emailVerified === null) {
          dbUser.emailVerified = new Date();
          dbUser.password = crypto.randomBytes(32).toString('hex');
          await dbUser.save();
        }

        token._id = dbUser._id.toString();
        token.isAdmin = Boolean(dbUser.isAdmin);
        token.name = dbUser.name;
        token.email = dbUser.email;
        token.picture = profile.picture || profile.image || null;
        token.provider = account.provider;
      }

      // Credentials login: `user` comes from authorize() below
      if (user?._id) {
        token._id = user._id;
        token.isAdmin = Boolean(user.isAdmin);
        token.name = user.name;
        token.email = user.email;
      }

      // The profile page calls update() after saving: re-read from the database instead of
      // trusting anything the browser sends.
      if (trigger === 'update' && token._id) {
        await db.connect();
        const fresh = await User.findById(token._id).select('name email isAdmin').lean();
        if (fresh) {
          token.name = fresh.name;
          token.email = fresh.email;
          token.isAdmin = Boolean(fresh.isAdmin);
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (token?._id) session.user._id = token._id;
      session.user.isAdmin = Boolean(token?.isAdmin);
      if (token?.name) session.user.name = token.name;
      if (token?.email) session.user.email = token.email;
      if (token?.picture) session.user.picture = token.picture;
      if (token?.provider) session.user.provider = token.provider;
      return session;
    },
  },
  providers: [
    CredentialsProvider({
      async authorize(credentials, req) {
        const email = clean(credentials?.email, 254).toLowerCase();
        const password = typeof credentials?.password === 'string' ? credentials.password : '';
        if (!email || !password || Buffer.byteLength(password) > 72) {
          throw new Error('Invalid email or password');
        }

        // Brute-force protection: 8 tries per 15 minutes for one email from one IP, and a
        // looser 100 per 15 minutes per IP (mobile networks put many customers behind one IP).
        const ip = clientIp(req);
        const [perAccount, perIp] = await Promise.all([
          checkLimit('login-acct', `${ip}:${email}`, { limit: 8, windowSec: 900 }),
          checkLimit('login-ip', ip, { limit: 100, windowSec: 900 }),
        ]);
        if (!perAccount.success || !perIp.success) {
          throw new Error('Too many attempts. Please try again in a few minutes.');
        }

        await db.connect();
        const user = await findByEmail(email);
        const passwordOk = await bcryptjs.compare(password, user ? user.password : DUMMY_HASH);
        if (user && passwordOk) {
          // Checked AFTER the password, so strangers can't use this to probe which emails exist
          if (user.emailVerified === null) throw new Error('EmailNotVerified');
          return {
            _id: user._id.toString(),
            name: user.name,
            email: user.email,
            isAdmin: user.isAdmin,
          };
        }
        throw new Error('Invalid email or password');
      },
    }),

    // Google OAuth
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),

    // Facebook OAuth
    FacebookProvider({
      clientId: process.env.FACEBOOK_CLIENT_ID,
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
    }),
  ],
});