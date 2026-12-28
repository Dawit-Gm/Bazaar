// Destination in : pages/api/admin/products/[id]/index.js  (replaces the whole file)
//
// Admin product read / update / delete. Every request re-checks the admin flag in the
// database (requireAdmin) and the update is validated: before, any string or negative
// number was saved as-is and `image.split(',')` crashed the endpoint on a missing image.
import mongoose from 'mongoose';
import { requireAdmin } from '../../../../../utils/requireAdmin';
import Product from '../../../../../models/Product';
import db from '../../../../../utils/db';

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// Accepts "a.jpg,b.jpg" (what the admin form sends) or an array.
// Only https:// links or paths on this site are allowed (no javascript: / data: URLs).
function parseImages(input) {
  const list = Array.isArray(input) ? input : typeof input === 'string' ? input.split(',') : [];
  const images = list.map((s) => String(s).trim()).filter(Boolean);
  if (images.length < 1 || images.length > 10) return null;
  const ok = images.every(
    (u) => u.length <= 500 && (/^https:\/\/[^\s]+$/.test(u) || /^\/(?![\/\\])[^\s]*$/.test(u))
  );
  return ok ? images : null;
}

// `currentSlug` is the slug already stored. Existing slugs (some contain spaces and capital
// letters, e.g. "Artisan Beaded Serving Tray") are public URLs that Google has indexed, so a slug
// that was NOT edited is kept exactly as it is; only a NEW slug is tidied (lowercase, hyphens).
function validate(body, currentSlug) {
  const b = body ?? {};
  const name = str(b.name, 200);
  const rawSlug = str(b.slug, 200);
  const slug = rawSlug === currentSlug ? rawSlug : rawSlug.toLowerCase().replace(/\s+/g, '-');
  const category = str(b.category, 100);
  const brand = str(b.brand, 100);
  const location = str(b.location, 200);
  const description = str(b.description, 5000);
  const nameAm = str(b.nameAm, 200); // optional
  const descriptionAm = str(b.descriptionAm, 5000); // optional
  const blank = (v) => v === '' || v === null || v === undefined; // Number('') would be 0
  const price = blank(b.price) ? NaN : Number(b.price);
  const countInStock = blank(b.countInStock) ? NaN : Number(b.countInStock);
  const image = parseImages(b.image);
  const bulky = b.bulky === true || b.bulky === 'true';

  if (!name) return { error: 'Name is required' };
  if (!slug || /[\/?#\\]/.test(slug)) return { error: 'Slug is required and cannot contain / ? # or \\' };
  if (!category) return { error: 'Category is required' };
  if (!brand) return { error: 'Brand is required' };
  if (!description) return { error: 'Description is required' };
  if (!Number.isFinite(price) || price < 0) return { error: 'Price must be a number, 0 or more' };
  if (!Number.isInteger(countInStock) || countInStock < 0) {
    return { error: 'Stock must be a whole number, 0 or more' };
  }
  if (!image) return { error: 'Add 1-10 image links (https://... or /images/...) separated by commas' };

  return { data: { name, nameAm, slug, category, brand, location, description, descriptionAm, price, countInStock, image, bulky } };
}

export default async function handler(req, res) {
  const user = await requireAdmin(req, res);
  if (!user) return;

  const { id } = req.query;
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid product id' });
  }

  if (req.method === 'GET') {
    const product = await Product.findById(id).lean();
    if (!product) return res.status(404).json({ message: 'Product not found' });
    return res.json(product);
  }

  if (req.method === 'PUT') {
    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const { data, error } = validate(req.body, product.slug);
    if (error) return res.status(422).json({ message: error });

    Object.assign(product, data);
    try {
      await product.save();
    } catch (err) {
      if (err?.code === 11000) return res.status(409).json({ message: 'Another product already uses this slug' });
      console.error('admin product update failed', err);
      return res.status(500).json({ message: 'Could not save the product' });
    }
    return res.json({ message: 'Product updated successfully' });
  }

  if (req.method === 'DELETE') {
    const product = await Product.findById(id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    await product.deleteOne();
    return res.json({ message: 'Product deleted successfully' });
  }

  res.setHeader('Allow', 'GET, PUT, DELETE');
  return res.status(405).json({ message: 'Method not allowed' });
}