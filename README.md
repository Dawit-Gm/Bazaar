<!-- Destination in : README.md  (replaces the whole file) -->
# Bazaar

**Bazaar** ([www.bazaar.et](https://www.bazaar.et)) is an Ethiopian online shop for authentic handcrafts, souvenirs and household essentials, priced in ETB with delivery in Addis Ababa. Customers send an **order request**; the shop **phones the customer about every order** to confirm the goods, the delivery price and the payment, and arranges delivery with an external provider.

This document is for developers: architecture, data model, API, security controls, setup and operations.

## Contents

1. [Architecture](#architecture)
2. [Order-request flow](#order-request-flow)
3. [Data models](#data-models)
4. [API reference](#api-reference)
5. [Security](#security)
6. [Design system](#design-system)
7. [Languages: Amharic and English](#languages-amharic-and-english)
8. [Admin: products, images and users](#admin-products-images-and-users)
9. [Environment variables](#environment-variables)
10. [Local setup](#local-setup)
11. [Data migrations](#data-migrations)
12. [External services](#external-services)
13. [Deployment](#deployment)
14. [SEO](#seo)
15. [Project structure](#project-structure)
16. [Scripts](#scripts)
17. [Known limitations and roadmap](#known-limitations-and-roadmap)

## Architecture

```
Browser ──► Vercel CDN ──► Next.js 16 (Pages Router, serverless functions)
                              ├── getServerSideProps pages  (home, search, product)  ──┐
                              ├── /api/* route handlers                                ├──► MongoDB Atlas (Mongoose 9)
                              │      ├── NextAuth (JWT sessions)                       │
                              │      ├── utils/requireAdmin  (DB re-check on admin routes)
                              │      ├── utils/rateLimit ───────────────────────────► Upstash Redis
                              │      ├── utils/notify ──────────────────────────────► Telegram Bot API
                              │      └── utils/email ───────────────────────────────► Resend (confirm / reset emails)
                              └── Cloudinary (signed uploads from the admin UI)
```

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (Pages Router, Turbopack) + React 18 |
| Styling | Tailwind CSS 3 with a custom design system (see [Design system](#design-system)); fonts through `next/font` |
| Languages | English (default) and Amharic (`/am`), Next.js built-in i18n routing plus a small dictionary helper (`utils/i18n.js`) |
| Database | MongoDB Atlas + Mongoose 9 / MongoDB driver 7 (needs Node 20.19+; transactions need a replica set, which Atlas always is) |
| Auth | NextAuth v4, JWT sessions (7 days): email + password, Google, Facebook |
| Images | Cloudinary (the browser uploads directly, with a signature from the server) |
| Rate limiting | Upstash Redis (`@upstash/ratelimit`, sliding window) |
| Order alerts | Telegram Bot API |
| Transactional email | Resend REST API (`utils/email.js`): account confirmation and password reset |
| Live chat | Tawk.to |
| Hosting | Vercel |

Design choices worth knowing:

- **The server is the only source of truth for money.** The browser sends product ids and quantities; prices, totals and stock are read and computed in the API.
- **Serverless-safe.** The MongoDB connection is cached on `global` (`utils/db.js`), and rate-limit counters live in Redis, not in memory.
- **Public pages are cacheable.** Product and search pages send `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`; APIs that return stock send `no-store`.

## Order-request flow

Delivery is performed by independent providers (taxi, pickup...). Bazaar only connects the customer with them, so **the delivery price is not known when the request is sent**.

```
pending ──► quoted ──► confirmed ──► dispatched ──► delivered
   │           │            │             │
   └───────────┴────────────┴─────────────┴──► cancelled
```

`pending` is created when the customer sends the request (stock is reserved). The shop then checks the goods, picks a delivery provider and moves the order to `quoted` with a delivery price; the customer accepts (`confirmed`) or cancels. A quoted order can be re-quoted if the fee changes.

| Status | Meaning | Who moves it |
| --- | --- | --- |
| `pending` | Request received, stock reserved, shop is checking the goods | created by the customer |
| `quoted` | Shop told the customer the delivery price | admin |
| `confirmed` | Customer agreed to the price | customer (`accept`) or admin |
| `dispatched` | Handed to the delivery provider | admin |
| `delivered` | Goods received (payment was agreed by phone) | admin |
| `cancelled` | Stopped by either side; reserved stock is returned | customer (while `pending`/`quoted`) or admin |

Rules enforced on the server:

- Stock is reserved with an atomic `findOneAndUpdate({ _id, countInStock: { $gte: qty } }, { $inc: { countInStock: -qty } })` inside a transaction, so two customers can never take the same unit. If there is **not enough stock the order is still accepted** as a *back order*: nothing is reserved for that line (`items[].reserved` is `0`), it is flagged "NOT IN STOCK" in Telegram and in the admin order, and you tell the customer by phone when you can get it.
- An **idempotency key** (unique per user) makes a double-click or retry create one order.
- At most **3 open orders per phone number**, 20 lines per order, quantity 1-10000 per line (`MAX_QTY` in `pages/api/orders/index.js`, also set in `pages/cart.js` and `components/CartDrawer.js`; it is only a safety net).
- Status changes follow a transition table; the update filter includes the status that was read, so two admins clicking at once cannot both succeed.
- A new request, an accepted quote and a cancellation each send a Telegram message to the shop's chat ids.

### Telling the customer the price is ready

When you quote an order the customer is told in three ways: **you phone them**, they get an **email** (`orderQuotedMessage` in `utils/email.js`, sent only to a confirmed address, and only when Resend is set up), and a **banner** (`components/OrderAlert.js`, backed by `/api/orders/attention`) appears on every page while they are signed in and an order is waiting for their answer.

### Deleting orders

On `/admin/orders`, open a `cancelled` or `delivered` order and press **Delete order**. Pending, quoted, confirmed and on-the-way orders must be cancelled first (which also returns reserved stock). Deleting a delivered order also removes it from the dashboard sales totals.

### Phone confirmation, payment and advance

The site does not mention cash on delivery or any payment method. **Every order is confirmed by phone**: you call the customer, check availability (and the date, for back-ordered lines), quote the delivery price, and agree how and when they pay. Delivery is done by an external provider that you arrange.

- **Optional advance payment.** When you quote an order you may enter an *advance payment* (part of the total or all of it) and a short message the customer can read (for example when it will be ready, or how to pay). The customer sees both on `/orders`. Leave the advance empty for no advance.
- **Advance protection.** If an advance was asked, press **Advance received** when the money arrived. **Mark on the way** stays disabled until then, and the API refuses `dispatched` too. Undo is possible before dispatch.
- After an advance is received the customer can no longer cancel online (they must call) and the price cannot be changed. If you cancel such an order the admin page reminds you to refund it by hand.
- There is no online payment, no automatic check of a transfer and no automatic refund.

## Data models

**User** (`models/User.js`)

| Field | Notes |
| --- | --- |
| `name` | trimmed, max 80 |
| `email` | unique, stored lowercase, max 254 |
| `password` | bcrypt hash (social accounts get a random unusable password) |
| `isAdmin` | boolean, default `false`, never accepted from a request body |
| `emailVerified` | `null` = password signup not confirmed yet (cannot log in), a date = confirmed, field missing = account older than this feature (treated as confirmed). Deliberately has no schema default |

**Token** (`models/Token.js`): one-time links. `user`, `type` (`verify` or `reset`), `tokenHash` (SHA-256, unique), `expiresAt` (TTL index deletes expired rows). Only one live token per user and type.

**Product** (`models/Product.js`)

| Field | Notes |
| --- | --- |
| `name`, `slug` (unique), `category`, `brand`, `description`, `location?` | English text. Older products may hold "English + Amharic" in one `name`; the UI still splits that correctly |
| `nameAm`, `descriptionAm` | Optional Amharic name (max 200) and description (max 5000). Shown on `/am` pages; everywhere else, or when empty, the English text is used. No migration is needed |
| `image` | array of URLs |
| `price` | `Number`, ETB, `min: 0` |
| `countInStock` | `Number`, `min: 0` |
| `sortOrder` | `Number`, smaller = shown first on the home page and in default search. Set from Admin > Products; products without a value (older ones) come first, newest first, until you arrange them. New products are appended to the end |
| Indexes | `{category, createdAt}`, `{brand}`, `{price}`, `{createdAt}`, `{sortOrder, createdAt}` |

**Order** (`models/Order.js`)

| Field | Notes |
| --- | --- |
| `user` | ref User |
| `items[]` | snapshot of `product`, `name`, `slug`, `image`, `price`, `quantity` (1-10000), `reserved` (units taken from stock; missing on old orders = all) |
| `paymentMethod` | `ARRANGED` (payment agreed by phone, all new orders) or `COD` (older orders) |
| `depositAmount`, `depositPaidAt`, `shopMessage` | Optional advance you asked for (ETB), when you received it, and a message the customer can read |
| `customer` | `name`, `phone` (normalized `+2519...` / `+2517...`), optional `city`, `address`, `note` |
| `itemsPrice`, `shippingPrice` (`null` until quoted), `totalPrice` | ETB |
| `deliveryProvider`, `adminNote`, `quotedAt` | filled when the shop quotes |
| `status` | `pending → quoted → confirmed → dispatched → delivered`, or `cancelled` |
| `idempotencyKey` | unique per user |
| Indexes | `{user, idempotencyKey}` unique, `{user, createdAt}`, `{customer.phone, status}`, `{status, createdAt}` |

## API reference

Auth column: **public** = no sign-in, **user** = signed-in customer, **admin** = signed in *and* `isAdmin` re-checked in the database on every call.

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/auth/signup` | POST | public | Create an account and email a confirmation link (rate limited) |
| `/api/auth/verify` | POST | public | Confirm an email address with the one-time token |
| `/api/auth/resend` | POST | public | Send the confirmation email again (generic answer) |
| `/api/auth/forgot` | POST | public | Email a password-reset link (generic answer) |
| `/api/auth/reset` | POST | public | Set a new password with the one-time token |
| `/api/auth/[...nextauth]` | GET/POST | public | NextAuth: login, session, OAuth callbacks |
| `/api/auth/update` | PUT | user | Change name; email/password also need the current password |
| `/api/products/[id]` | GET | public | Current `name, slug, price, countInStock, image` of one product (`no-store`) |
| `/api/orders` | POST | user | Create an order request |
| `/api/orders/mine` | GET | user | The signed-in customer's orders |
| `/api/orders/[id]` | PUT | user | Customer action: `accept` a quote or `cancel` |
| `/api/orders/attention` | GET | user | Number of the caller's orders waiting for their answer (`quoted`), for the banner |
| `/api/admin/orders` | GET | admin | Order list with per-status counts, paginated |
| `/api/admin/orders/[id]` | GET/PUT/DELETE | admin | Read an order; quote, confirm, dispatch, deliver, cancel; DELETE removes a `cancelled` or `delivered` order for good (test orders, scams). Quoting also emails the customer |
| `/api/admin/products` | GET/POST | admin | List / create products |
| `/api/admin/products/reorder` | PUT | admin | Save the arranged order: body `{ ids: [...] }` from first to last |
| `/api/admin/products/[id]` | GET/PUT/DELETE | admin | Read, validated update, delete |
| `/api/admin/users` | GET | admin | List users |
| `/api/admin/users/[id]` | GET/PUT/DELETE | admin | Read a user (no password), update `name` / `isAdmin` / confirm the email by hand, delete. You cannot demote or delete yourself, and an admin must lose admin rights before being deleted |
| `/api/admin/notify-test` | GET | admin | Sends a test Telegram message to every chat id and reports exactly what is wrong (bot token, Start not pressed, wrong chat id). Never shows the token |
| `/api/admin/summary` | GET | admin | Dashboard totals: users, products, orders per status, sales from delivered orders |
| `/api/admin/cloudinary-sign` | POST | admin | Signature for a direct Cloudinary upload (signed for folder `bazaar`, formats jpg/jpeg/png/webp). Also returns `cloudName` and `apiKey`, and answers 500 with the names of any missing environment variables |

Every handler rejects methods it does not serve (405) and returns JSON errors (`{ "message": "..." }`).

## Security

### Authentication and sessions

- Passwords: bcrypt (async, cost 10), 8-72 bytes (bcrypt ignores everything after 72). Older accounts with 6-7 character passwords can still sign in; the minimum applies to new passwords.
- Sessions: JWT, 7 days. `isAdmin` in the token is only a UI hint; **every admin API calls `utils/requireAdmin`**, which loads the user from MongoDB and checks `isAdmin === true`, so a demoted or deleted admin loses access immediately.
- Email is stored lowercase; login finds older mixed-case accounts through a case-insensitive collation fallback.
- Login with an unknown email runs a dummy bcrypt compare so response time does not reveal which emails exist.
- Google sign-in requires `email_verified === true`; Facebook requires an email. Without this anyone could claim an address that is not theirs.
- **Email confirmation.** New email+password accounts are stored with `emailVerified: null` and cannot log in until the link in the confirmation email is used. Accounts created before this existed have no `emailVerified` field and are treated as confirmed. Google/Facebook accounts are confirmed on creation. If someone signs in with Google using an address that already has an *unconfirmed* password account, the account is confirmed and its password replaced, which locks out whoever registered it first.
- **One-time links** (`models/Token.js`, `utils/tokens.js`): 32 random bytes, only the SHA-256 hash is stored, single use (deleting the row is the claim), expiry 24 h (confirm) / 1 h (reset), automatic cleanup by a MongoDB TTL index. `forgot` and `resend` always give the same answer, so they don't reveal which emails exist. Links use `SITE_URL`, never the request's Host header.
- Profile update: changing the email or password requires the **current password**; Google/Facebook accounts can only change their name.
- `login?redirect=` only accepts same-site paths (`/cart`, never `https://...` or `//host`), which closes the open-redirect hole.

### Rate limits

All limits are shared across serverless instances through Upstash Redis. Limits are deliberately generous because many Ethiopian mobile customers share one carrier IP (CGNAT). If Redis is unreachable the limiter **fails open** (logs the error and allows the request), so an Upstash outage never blocks customers.

| Bucket | Applies to | Limit |
| --- | --- | --- |
| `signup` | `/api/auth/signup`, per IP | 10 / hour |
| `login-acct` | credentials login, per IP + email | 8 / 15 min |
| `login-ip` | credentials login, per IP | 100 / 15 min |
| `profile` | `/api/auth/update`, per user | 10 / hour |
| `verify`, `reset` | one-time-link endpoints, per IP | 30 / hour, 20 / hour |
| `verify-resend`, `forgot` | email-sending endpoints, per IP | 10 / hour each |
| `verify-resend-email`, `forgot-email` | per target address | 3 / hour each |
| `order-ip` | `POST /api/orders`, per IP | 20 / hour |
| `order-user` | `POST /api/orders`, per account | 5 / hour |
| `order-self` | `PUT /api/orders/[id]`, per IP | 30 / hour |
| `order-attention` | `GET /api/orders/attention`, per IP | 240 / hour |

Plus a cap of 3 open orders per phone number. Without the Upstash variables the limiter falls back to per-instance memory, which is fine for local development but only best-effort on Vercel.

### HTTP and input hardening

- `next.config.js` sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and `Strict-Transport-Security` (1 year, without `includeSubDomains`).
- User input is validated and length-limited on the server; search input is escaped before it reaches a regular expression; Telegram messages escape HTML.
- Admin product updates validate ObjectId, price/stock numbers, slug characters and image URLs (`https://` or site paths only). An unedited slug is kept exactly as stored, so existing product URLs never change by accident.
- The public product API returns five fields instead of the full document.
- Mongoose 9 queries use `returnDocument: 'after'` (the old `new: true` option is deprecated).
- `.env` files are git-ignored; only `.env.example` (names, no values) is committed. Never put a secret behind a `NEXT_PUBLIC_` name.

### Not done yet

See [Known limitations](#known-limitations-and-roadmap): no Content-Security-Policy header, and sessions can't be revoked after a password reset.

## Design system

An "editorial bazaar" look: warm ivory paper, ink text, one clay accent, serif headings.

- **Tokens** live in `tailwind.config.js`: `ivory` (page), `sand` (alternate areas), `line` (dividers), `stone` (secondary text), `ink` (text, primary buttons), `clay` (accent, with `dark` and `tint`), `success`, `danger`. All text/background pairs meet WCAG AA contrast.
- **Fonts** (`pages/_app.js`, self-hosted by `next/font`): Fraunces (headings), Inter (body), with Noto Serif/Sans Ethiopic as fallbacks so Amharic text matches the Latin fonts. If a build ever fails on a font name, remove that single font line.
- **Global styles** (`styles/globals.css`) keep the legacy class names used by older pages (`primary-button`, `default-button`, `card`, `alert-error`) and restyle them, so admin and account pages follow the new look without being rewritten. Use `/* */` comments only: a `//` line breaks the CSS build.
- **Brand:** `components/Logo.js` (arch "B"), `public/site.webmanifest`. Shop contact details (phone, address, opening hours) are edited in one place: `components/siteInfo.js` (an empty `hours` hides that line).
- **Home banner** (`pages/index.js`): phone height is the `aspect-[...]` value on the line marked `PHONE HEIGHT`; on desktop the width is limited by `lg:max-w-[900px]`. Best banner files are all the same size and ratio (for example 1500 x 500, 3:1).

## Languages: Amharic and English

- **Routing:** `next.config.js` declares `i18n: { locales: ['en', 'am'], defaultLocale: 'en' }`. English keeps the plain URLs; Amharic pages live under `/am`. The `LanguageSwitcher` (always labelled "Language · ቋንቋ") sets the `NEXT_LOCALE` cookie.
- **Text:** dictionaries `locales/en.js` and `locales/am.js` (flat keys, `{placeholders}`), used through `useT()` / `translate()` / `formatPrice()` / `localePath()` in `utils/i18n.js`. Prices show as `ETB 1,500` in English and `1,500 ብር` in Amharic.
- **Always add a key to both files**, then run `npm run check:i18n`: it fails if the key sets or placeholders differ.
- **Product text:** `productNames(product, locale)` and `productDescription(product, locale)` choose the Amharic or English text; the cart stores `nameAm` so cart pages and the cart drawer follow the language. Search matches both `name` and `nameAm`.
- **Styling:** `<div lang={locale}>` wraps the app; `[lang='am']` rules in `globals.css` raise line height and remove letter-spacing.
- **SEO:** `AM_INDEXABLE` in `utils/i18n.js` is `false`, so `/am` pages are `noindex` and excluded from the sitemap (`AMHARIC_PENDING` in `next-sitemap.config.js`). Switch both on only when the Amharic site is complete. SEO data (titles, JSON-LD) stays in English for now.
- **Translated so far:** header, footer, cart drawer, product cards, product page labels, cart page product names. Still English-only: home texts, search page texts, cart/checkout/orders, login and account pages, about and contact, emails.

## Admin: products, images and users

**Product images.** On `/admin/product/[id]` the "Upload picture" button sends the file straight from the browser to Cloudinary (it never passes through our server), using a signature from `/api/admin/cloudinary-sign`. The returned `https://res.cloudinary.com/...` link is added to the product's `image` list; the product only stores that link, and customers load the picture from Cloudinary's CDN. **Press Update to save the product** after uploading. Upload errors name the failing step (signature or Cloudinary) and the reason. If uploads fail with a 401, check `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_API_KEY` and `CLOUDINARY_SECRET` against the Cloudinary dashboard, then restart `npm run dev` or redeploy (`NEXT_PUBLIC_*` values are fixed at build time).

**Product order.** `/admin/products` is shown in the same order customers see. **Top**, **↑** and **↓** move a product and save the whole list at once (`/api/admin/products/reorder`). The home page and the default "featured" search sort use this order; the "newest", "lowest price" and "highest price" search sorts ignore it.

**Product text.** The same page has optional Amharic name and description fields (see [Languages](#languages-amharic-and-english)).

**Users.** `/admin/users` lists accounts; **Edit** opens `/admin/user/[id]`: change the name, grant or remove admin rights, or mark an unconfirmed email as confirmed (useful while email sending is not set up). Email and password cannot be edited by an admin, and the password hash is never sent to the browser.

## Environment variables

Copy `.env.example` to `.env` for local work and add the same names in Vercel (Settings → Environment Variables).

| Variable | Required | Secret | Purpose |
| --- | --- | --- | --- |
| `MONGODB_URI` | yes | yes | MongoDB Atlas connection string |
| `NEXTAUTH_URL` | yes | no | Site address (`http://localhost:3000` locally) |
| `NEXTAUTH_SECRET` | yes | yes | Signs session tokens (`openssl rand -base64 32`) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | for Google login | secret | OAuth credentials |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | for One Tap | no | Same client id, used in the browser |
| `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` | for Facebook login | secret | OAuth credentials |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_API_KEY` | for uploads | no | Cloudinary public values (must match the dashboard exactly) |
| `CLOUDINARY_SECRET` | for uploads | yes | Signs upload requests (the server also accepts the name `CLOUDINARY_API_SECRET`) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | production | token is secret | Rate limiting (use the read-write token) |
| `TELEGRAM_BOT_TOKEN` | for alerts | yes | Bot from @BotFather |
| `TELEGRAM_CHAT_IDS` | for alerts | no | Comma-separated chat ids that receive alerts |
| `EMAIL_API_KEY`, `EMAIL_FROM` | for sign-up email | key is secret | Transactional email (Resend API in `utils/email.js`; the sending domain must be verified with the provider) |
| `NEXT_PUBLIC_TAWKTO_PROPERTY_ID`, `NEXT_PUBLIC_TAWKTO_WIDGET_ID` | for chat | no | Tawk.to ids |
| `NEXT_PUBLIC_SITE_URL` / `SITE_URL` | optional | no | Public address, default `https://www.bazaar.et` (`utils/site.js`, sitemap) |

## Local setup

Prerequisites: Node.js 22, a MongoDB Atlas cluster, a Cloudinary account.

```bash
git clone https://github.com/Dawit-Gm/Bazaar.git
cd Bazaar
npm install
cp .env.example .env        # then fill in the values
npm run dev                 # http://localhost:3000
```

- Orders use MongoDB **transactions**, so use Atlas (or a local replica set). A plain standalone `mongod` will fail on checkout.
- **First admin:** register a normal account on `/register`, then set `isAdmin: true` on that user in the Atlas console. There is no code path that creates admins.
- **Local Redis is optional:** without the Upstash variables, rate limits use in-process memory.
- Quick check of the order flow: add an item to the cart, send a request, then open `/admin/orders` as the admin.

## Data migrations

Run these once in `mongosh` / the Atlas shell **before deploying the code that needs them**.

**1. Product price: string → number** (needed by `models/Product.js` and the order API)

```javascript
db.products.find({ price: { $type: "string" } }).forEach(p => {
  const n = Number(String(p.price).replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(n)) { print("BAD PRICE", p._id, p.price); return; }
  db.products.updateOne({ _id: p._id }, { $set: { price: n } });
});
db.products.countDocuments({ price: { $type: "string" } }); // must be 0
```

**2. User email: lowercase** (needed by `models/User.js`)

```javascript
// a) any mixed-case emails?
db.users.find({ email: /[A-Z]/ }, { email: 1 });
// b) would lowercasing create duplicates? this must return nothing
db.users.aggregate([
  { $group: { _id: { $toLower: "$email" }, n: { $sum: 1 }, ids: { $push: "$_id" } } },
  { $match: { n: { $gt: 1 } } }
]);
// c) if b) is empty, lowercase them all
db.users.updateMany({}, [{ $set: { email: { $toLower: "$email" } } }]);
```

If step b) returns rows, resolve those duplicate accounts by hand first.

## External services

**Upstash Redis (rate limiting).** Create a free database, then copy the REST URL and the **read-write** token (untick "Read-Only Token") into the two `UPSTASH_*` variables, locally and on Vercel. Test: sign up 11 times from one IP within an hour, the 11th gets HTTP 429.

**Telegram alerts.** Create a bot with @BotFather and put its token in `TELEGRAM_BOT_TOKEN`. Each person who should receive alerts opens the bot and presses **Start**; collect their numeric chat ids (for example by calling `getUpdates` once) and list them in `TELEGRAM_CHAT_IDS`, comma separated. The alert account can be different from the shop's public phone number. If no alert arrives, open `/api/admin/notify-test` while signed in as admin: it names the problem (it also lists the names of any Telegram-looking environment variables, which reveals typos; `TELEGRAM_TOKEN` and `TELEGRAM_CHAT_ID` are accepted as alternative names). `utils/notify.js` never throws and gives up after 4 seconds, so Telegram problems cannot break an order. If the token ever leaks, revoke it with `/revoke` in BotFather.

**Email (confirm and reset links).** The code calls the Resend API (`utils/email.js`: one `fetch` to `https://api.resend.com/emails`, 8 second timeout, never throws).

1. Create a Resend account and **Domains → Add Domain**. A subdomain such as `mail.bazaar.et` keeps the main domain's reputation separate; the root domain also works.
2. Add the DNS records Resend shows (DKIM TXT `resend._domainkey`, SPF TXT and MX on `send`) where `bazaar.et` DNS is managed. Many DNS panels want only the part before your domain (`send`, not `send.mail.bazaar.et`). If the MX priority clashes with an existing record, use another number.
3. Click **Verify DNS Records**; it usually takes minutes, sometimes up to 72 hours.
4. **API Keys → Create API Key**, permission **Sending access**, limited to that domain. The key is shown once.
5. Set `EMAIL_API_KEY=<key>` and `EMAIL_FROM="Bazaar <no-reply@mail.bazaar.et>"` (the address must belong to the verified domain) locally in `.env` and in Vercel (without the quotes), then **redeploy**: Vercel applies environment changes only to new deployments.

Locally, leave `EMAIL_API_KEY` empty: the email text and its link are printed in the terminal, and `NEXT_PUBLIC_SITE_URL=http://localhost:3000` makes that link open your local site. If the provider call fails the signup still succeeds and the user can use "send again". To switch provider, only the `fetch` call in `sendEmail()` changes.

**Tawk.to.** The widget is mounted once, in `_app.js` (`components/TawkTo.js`) and hidden on `/admin` pages. The visitor name and email are sent only when they change (NextAuth refreshes the session whenever the browser window regains focus, and re-sending each time caused the runtime error "Socket server did not execute the callback for setAttributes"). Tawk.to has no documented way for a website to trigger an owner alert, so order alerts use Telegram. Install the Tawk.to mobile app for chat notifications.

**Cloudinary.** The admin form asks `/api/admin/cloudinary-sign` for a signature, then uploads directly to Cloudinary (see [Admin](#admin-products-images-and-users)). Use JPG, PNG or WebP up to 5 MB.

## Deployment

Vercel deploys from GitHub on every push to `main`.

1. Add every variable from the table above in Vercel → Settings → Environment Variables.
2. Set `NEXTAUTH_URL=https://www.bazaar.et`.
3. Make sure the apex domain redirects to `www` (Vercel → Domains). Every canonical URL, sitemap entry and Telegram link uses `https://www.bazaar.et`.
4. Run the [data migrations](#data-migrations) before the first deploy that needs them.
5. After deploying, check `/api/seed` returns 404, `/login?redirect=https://example.com` stays on the site, and a non-admin account gets 403 from `/api/admin/orders`.
6. Register with a real address and confirm the email arrives (check spam the first time), then test "Forgot password".
7. The Vercel build command must stay the default `next build`, so that `postbuild` (sitemap) runs. `/service`, `/services` redirect permanently to `/about` (`next.config.js`).

## SEO

- `DefaultSeo` (next-seo) on the home, about, search and product pages. Pages without it get a `<title>` from `Layout`'s `title` prop; admin and account routes are `noindex`.
- Product pages: server-rendered, real 404 for unknown slugs, canonical URL, `Product` JSON-LD.
- `next-sitemap` runs after each build (`postbuild`), adds every product URL from MongoDB (if the database is unreachable at build time it adds none and the build still succeeds), excludes `/admin`, `/api`, `/cart`, `/profile`, `/orders`, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, and writes `robots.txt` with matching `Disallow` rules. The sitemap is regenerated on each deployment, so a newly added product appears after the next deploy.

## Project structure

```
components/   Layout (header, footer, menu), Logo, LanguageSwitcher, siteInfo (shop details), CartDrawer,
              ProductItem, LoginModal, TawkTo, RememberSocialUser
models/       User, Product, Order, Token (Mongoose)
pages/
  index, search, product/[slug], cart, orders, profile, login, register, about, contact
  verify-email, forgot-password, reset-password
  admin/      dashboard, products, product/[id], orders, users, user/[id]
  api/
    auth/     [...nextauth], signup, update, verify, resend, forgot, reset
    orders/   index (create), mine, [id] (customer actions)
    products/ [id]
    admin/    orders, products, users, summary, cloudinary-sign
utils/
  db.js           cached Mongoose connection
  requireAdmin.js DB-backed admin check
  rateLimit.js    Upstash limiter (fail-open) + memory fallback
  notify.js       Telegram alerts
  email.js        Transactional email (confirm / reset links)
  tokens.js       One-time link tokens (hashed, single use)
  i18n.js         locale helpers, translate, formatPrice, productNames
  format.js       number formatting
  Store.js        cart state (localStorage, key bazaar-cart)
  site.js         SITE_URL
  error.js        error message helper
locales/        en.js, am.js (UI text dictionaries)
scripts/        check-i18n.js (dictionary check)
styles/         globals.css (design tokens in tailwind.config.js)
next.config.js    security headers, i18n routing, /service redirects
eslint.config.mjs ESLint 9 flat config (eslint-config-next)
next-sitemap.config.js
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build (runs `postbuild` → sitemap and robots.txt) |
| `npm run start` | Start the production build |
| `npm run sitemap` | Regenerate sitemap and robots.txt by hand |
| `npm run lint` | ESLint 9 (`eslint .`, flat config in `eslint.config.mjs`) |
| `npm run check:i18n` | Checks that `locales/en.js` and `locales/am.js` have the same keys and placeholders. Needs `"check:i18n": "node scripts/check-i18n.js"` in `package.json` |

Before committing: `npm run lint`, `npm run check:i18n`, `npm run build`.

## Known limitations and roadmap

**Security**

- **Sessions are JWTs and can't be revoked.** After a password reset an already logged-in browser stays logged in until its 7 days end. A `passwordChangedAt` field compared in the `jwt` callback would fix it.
- **Accounts created before email confirmation existed are trusted as they are.** Review the user list once for addresses you don't recognise.
- **No Content-Security-Policy header yet.** Needs an allow-list for Google Identity, Facebook, Tawk.to and Cloudinary; roll it out first as `Content-Security-Policy-Report-Only`.
- **Dependencies:** `npm audit` is clean. Run it again after each upgrade and never use `npm audit fix --force`.

**Product**

- Reserved stock for `pending` orders is only released when the order is cancelled. An automatic expiry for unconfirmed requests would stop abandoned requests from holding stock.
- Payment is agreed by phone. There is no online payment gateway, no automatic check of a transfer and no automatic refund.

**Catalogue and languages**

- **Amharic is partial.** Finish the remaining pages and emails, then set `AM_INDEXABLE = true` and empty `AMHARIC_PENDING` (see Languages).
- Product categories are stored in English only; an Amharic category dictionary is still needed.
- Order lines store the English product name only (`nameAm` is not copied into orders).
- No products can be bought until the catalogue is filled: add products with photos and, ideally, Amharic names.
- Shop opening hours are empty in `components/siteInfo.js` and therefore hidden.
- Ideas not built: Telegram auto-post of new products, share buttons, customer reviews, an order-status page.

**Tooling**

- Two React Hooks rules from `eslint-config-next@16` (`set-state-in-effect`, `refs`) are set to `warn` in `eslint.config.mjs`; new code should not trigger them.
- `@fortawesome/fontawesome-free` is still imported by `pages/cart.js` and the product page although the icons are no longer used; the package can be removed once those imports are deleted.
- React 18 → 19 upgrade (Next 16 prefers 19) once the remaining dependencies support it.