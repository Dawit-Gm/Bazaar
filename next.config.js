// Destination in : next.config.js  (replaces the whole file)
const securityHeaders = [
  // Browsers remember to use HTTPS for 1 year. Add "; includeSubDomains" only if EVERY
  // subdomain of bazaar.et (mail, blog, ...) also works over HTTPS.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Amharic pages live under /am (for example /am/search); English keeps today's URLs.
  i18n: {
    locales: ['en', 'am'],
    defaultLocale: 'en',
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // The old "Passport & Visa Services" page was removed. Permanent redirects pass its search
  // ranking to /about and keep old links and bookmarks working.
  async redirects() {
    return [
      { source: '/service', destination: '/about', permanent: true },
      { source: '/services', destination: '/about', permanent: true },
      { source: '/services/', destination: '/about', permanent: true },
    ];
  },
};

module.exports = nextConfig;