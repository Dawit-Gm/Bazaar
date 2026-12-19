// Destination in your repo: pages/api/products/[id].js  (replaces the whole file)
//
// Public endpoint used by the cart, home page, search and product page to check the
// CURRENT price and stock of one product. It returned the whole database document before;
// now it returns only those four fields plus the name/slug/first image.
import mongoose from 'mongoose';
import Product from '../../../models/Product';
import db from '../../../utils/db';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { id } = req.query;
  if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid product id' });
  }

  await db.connect();
  const product = await Product.findById(id)
    .select('name slug price countInStock image')
    .lean();
  if (!product) return res.status(404).json({ message: 'Product not found' });

  // Stock changes with every order, so this answer must never be cached
  res.setHeader('Cache-Control', 'no-store');
  return res.json(product);
}