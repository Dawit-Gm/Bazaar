// Destination in repo: utils/site.js  (new file)
//
// ONE place for the public site address. The live home page declares
// https://www.bazaar.et/ as its canonical URL, so every other page, the sitemap and the
// Telegram links use the same host. Override with NEXT_PUBLIC_SITE_URL if the domain changes.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.bazaar.et').replace(/\/+$/, '');