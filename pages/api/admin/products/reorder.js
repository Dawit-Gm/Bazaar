// Destination in : pages/api/admin/products/reorder.js  (NEW file)
//
// Saves the order you arranged in Admin > Products. Body: { ids: ["<productId>", ...] } listed
// from first to last as customers should see them. Admin only (checked in the database).
import mongoose from 'mongoose';
import Product from '../../../../models/Product';
import db from '../../../../utils/db';
import { requireAdmin } from '../../../../utils/requireAdmin';

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    res.setHeader('Allow', 'PUT');
    return res.status(405).json({ message: 'Method not allowed' });
  }
  if (!(await requireAdmin(req, res))) return;

  const ids = req.body?.ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 2000) {
    return res.status(400).json({ message: 'Send a list of product ids' });
  }
  if (!ids.every((id) => typeof id === 'string' && mongoose.isValidObjectId(id))) {
    return res.status(400).json({ message: 'Invalid product id in the list' });
  }
  if (new Set(ids).size !== ids.length) {
    return res.status(400).json({ message: 'Duplicate product id in the list' });
  }

  await db.connect();
  await Product.bulkWrite(
    ids.map((id, index) => ({
      updateOne: { filter: { _id: id }, update: { $set: { sortOrder: index } } },
    }))
  );
  res.json({ message: 'Order saved' });
}