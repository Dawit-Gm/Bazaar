# Bazaar

**Bazaar** is an Ethiopian e-commerce platform connecting local artisans and manufacturers with customers across Ethiopia. Shop authentic handcrafted souvenirs — wood & leather crafts, metalwork, religious artifacts, and handicrafts — alongside everyday plastic household products, all priced in ETB with delivery in Addis Ababa.

🌐 Live site: [https://www.bazaar.et](https://www.bazaar.et)

## Features

- **Product catalog** with categories: Home & Plastics, Souvenirs & Crafts, Beauty & Women's Products
- **Bilingual support** — English and Amharic
- **Cart & cash-on-delivery ordering** with manual fulfillment workflow
- **User accounts** — registration, profiles, order history (NextAuth)
- **Admin dashboard** — manage products, users, and orders
- **Live customer chat** (Tawk.to)
- **SEO** — sitemap, structured data, Open Graph tags, Google Search Console verified

## Tech Stack

| Layer      | Technology |
|------------|------------|
| Framework  | Next.js (Pages Router) + React 18 |
| Styling    | Tailwind CSS |
| Database   | MongoDB + Mongoose |
| Auth       | NextAuth.js v4 |
| Images     | Cloudinary |
| Deployment | Vercel |

## Getting Started

### Prerequisites

- Node.js ^22.0.0
- A MongoDB database (local or [MongoDB Atlas](https://cloud.mongodb.com))
- A [Cloudinary](https://cloudinary.com) account (for product images)

### Installation

```bash
git clone https://github.com/Dawit-Gm/Bazaar.git
cd Bazaar
npm install
```

### Environment Variables

Create a `.env` file in the project root:

```env
MONGODB_URI=mongodb+srv://&lt;user&gt;:&lt;password&gt;@&lt;cluster&gt;/bazaar
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=&lt;generate with: openssl rand -base64 32&gt;
CLOUDINARY_CLOUD_NAME=&lt;your-cloud-name&gt;
CLOUDINARY_API_KEY=&lt;your-api-key&gt;
CLOUDINARY_API_SECRET=&lt;your-api-secret&gt;
TAWK_PROPERTY_ID=&lt;your-tawkto-property-id&gt;
TAWK_WIDGET_ID=&lt;your-tawkto-widget-id&gt;
```

### Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command         | Description                          |
|-----------------|--------------------------------------|
| `npm run dev`   | Start development server             |
| `npm run build` | Production build                     |
| `npm run start` | Start production server (after build)|
| `npm run lint`  | Run ESLint                           |
| `npm run sitemap` | Regenerate sitemap                 |

## Deployment

The site deploys automatically on **Vercel** via GitHub integration. Set the environment variables above in the Vercel project settings.

## Project Structure

```
components/    Layout, header, product cards, chat widget
pages/         Routes (home, search, cart, admin, auth)
pages/api/     API routes (auth, products, admin)
models/        Mongoose schemas (Product, User)
utils/         DB connection, global store, helpers
public/        Static assets, sitemap, robots.txt
```

## Security Notes

- Admin credentials are never committed to this repository
- Seeding is disabled in production
- Report vulnerabilities via the contact page on the live site

## License & Contact

© 2026 Bazaar. All rights reserved.
Contact: via [bazaar.et/contact](https://www.bazaar.et/contact)