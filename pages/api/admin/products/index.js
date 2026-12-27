// Destination in: pages/api/admin/products/index.js  (replaces the whole file)
//
// Admin product list (GET) and "new product" (POST). Every request re-checks the admin flag
// in the database through requireAdmin. The detailed edit / delete handler lives in
// pages/api/admin/products/[id]/index.js (a different file).
import { requireAdmin } from '../../../../utils/requireAdmin';
import Product from '../../../../models/Product';
import db from '../../../../utils/db';

const handler = async (req, res) => {
  if (!(await requireAdmin(req, res))) return;

  if (req.method === 'GET') {
    return getHandler(req, res);
  } else if (req.method === 'POST') {
    return postHandler(req, res);
  } else {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).send({ message: 'Method not allowed' });
  }
};

// Creates a placeholder product; the admin then fills it in on the edit page.
const postHandler = async (req, res) => {
  await db.connect();
  // A new product goes to the END of the arranged list (you can move it up afterwards)
  const last = await Product.findOne().sort({ sortOrder: -1 }).select('sortOrder').lean();
  const newProduct = new Product({
    sortOrder: (last && Number.isFinite(last.sortOrder) ? last.sortOrder : 0) + 1,
    name: 'sample name',
    slug: 'sample-name-' + Date.now(),
    image: ['/images/shirt1.jpg'],
    price: 0,
    category: 'sample category',
    brand: 'sample brand',
    countInStock: 0,
    description: 'sample description',
    numberOfviews: 0,
  });

  const product = await newProduct.save();
  res.send({ message: 'Product created successfully', product });
};

const getHandler = async (req, res) => {
  await db.connect();
  const products = await Product.find({}).sort({ sortOrder: 1, createdAt: -1, _id: -1 }).lean();
  res.send(products);
};

export default handler;