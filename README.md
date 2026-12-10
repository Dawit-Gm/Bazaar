# Bazaar

**Bazaar** is an Ethiopian e-commerce platform connecting local artisans and manufacturers with customers across Ethiopia. Shop authentic handcrafted souvenirs — wood & leather crafts, metalwork, religious artifacts, and handicrafts — alongside everyday household essentials and women's products, all priced in ETB with delivery in Addis Ababa.

🌐 Live site: [https://www.bazaar.et](https://www.bazaar.et)

## Features

- **Product catalog** across categories: Home & Plastics, Souvenirs & Crafts (wood, leather, metalwork, religious artifacts, handicrafts), and Beauty & Women's Products
- **Bilingual support** — English and Amharic
- **Cart & cash-on-delivery ordering** with manual fulfillment workflow
- **User accounts** — registration, profiles (NextAuth)
- **Admin dashboard** — manage products, users, and orders
- **Live customer chat** (Tawk.to)
- **SEO** — sitemap, structured data, Open Graph tags, Google Search Console verified

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js (Pages Router) + React 18 |
| Styling | Tailwind CSS |
| Database | MongoDB + Mongoose |
| Auth | NextAuth.js v4 |
| Images | Cloudinary |
| Deployment | Vercel |

## Getting Started

### Prerequisites

- Node.js ^22.0.0
- A MongoDB database (local or [MongoDB Atlas](https://cloud.mongodb.com))
- A [Cloudinary](https://cloudinary.com) account (for product images)


### Environment Variables

Create a `.env` file in the project root:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/bazaar
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=<generate with: openssl rand -base64 32>
CLOUDINARY_CLOUD_NAME=<your-cloud-name>
CLOUDINARY_API_KEY=<your-api-key>
CLOUDINARY_API_SECRET=<your-api-secret>
TAWK_PROPERTY_ID=<your-tawkto-property-id>
TAWK_WIDGET_ID=<your-tawkto-widget-id>
```

### Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To create the first admin account: register a normal user on `/register`, then set `isAdmin: true` on that user directly in the MongoDB Atlas console.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run start` | Start production server (after build) |
| `npm run lint` | Run ESLint |
| `npm run sitemap` | Regenerate sitemap |

## Deployment

The site deploys automatically on **Vercel** via GitHub integration. Set the environment variables above in the Vercel project settings.

## Project Structure

```javascript
components/    Layout, header, product cards, chat widget
pages/         Routes (home, search, cart, admin, auth)
pages/api/     API routes (auth, products, admin)
models/        Mongoose schemas (Product, User)
utils/         DB connection, global store, helpers
public/        Static assets, sitemap, robots.txt
```

## Security Notes

- Admin credentials are never committed to this repository
- No database seeding endpoint is exposed in production
- Report vulnerabilities via the contact page on the live site

## License & Contact

© 2026 Bazaar. All rights reserved.
Contact: via [bazaar.et/contact](https://www.bazaar.et/contact)