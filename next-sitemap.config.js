// Destination in: next-sitemap.config.js  (replaces the whole file)
//
// Runs after every build (add  "postbuild": "next-sitemap"  to package.json "scripts").
// Product pages are rendered on the server, so next-sitemap can't discover them by itself:
// additionalPaths() reads the product slugs from MongoDB and adds them. If the database is
// unreachable the build still succeeds and the sitemap simply has no product URLs.

const SITE_URL = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://www.bazaar.et').replace(
  /\/+$/,
  ''
);

// Pages that must not appear in Google
const PRIVATE = [
  '/admin', '/admin/*', '/api/*', '/cart', '/profile', '/orders', '/login', '/register',
  '/verify-email', '/forgot-password', '/reset-password', '/404',
];

// Amharic pages (/am/...) stay out of the sitemap until the Amharic site is complete (last batch).
const AMHARIC_PENDING = ['/am', '/am/*'];

/** @type {import('next-sitemap').IConfig} */
module.exports = {
  siteUrl: SITE_URL,
  generateRobotsTxt: true,
  changefreq: 'weekly',
  priority: 0.7,
  exclude: [...PRIVATE, ...AMHARIC_PENDING],
  robotsTxtOptions: {
    policies: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin', '/api/', '/cart', '/profile', '/orders', '/login', '/register',
          '/verify-email', '/forgot-password', '/reset-password',
        ],
      },
    ],
  },

  additionalPaths: async (config) => {
    try {
      // load MONGODB_URI from .env / .env.local the same way Next.js does
      require('@next/env').loadEnvConfig(process.cwd());
      const uri = process.env.MONGODB_URI;
      if (!uri) {
        console.warn('[sitemap] MONGODB_URI not set, skipping product URLs');
        return [];
      }
      const mongoose = require('mongoose');
      const conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 8000 }).asPromise();
      try {
        const products = await conn.db
          .collection('products')
          .find({}, { projection: { slug: 1, updatedAt: 1 } })
          .toArray();
        const out = [];
        for (const p of products) {
          if (!p.slug) continue;
          const field = await config.transform(config, `/product/${encodeURIComponent(p.slug)}`);
          if (p.updatedAt) field.lastmod = new Date(p.updatedAt).toISOString();
          out.push(field);
        }
        console.log(`[sitemap] added ${out.length} product URLs`);
        return out;
      } finally {
        await conn.close();
      }
    } catch (err) {
      console.warn('[sitemap] could not read products, skipping them:', err.message);
      return [];
    }
  },
};