// Destination in : pages/search.js  (replaces the whole file)
import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useContext } from 'react';
import { toast } from 'react-toastify';
import { DefaultSeo } from 'next-seo';
import XCircleIcon from '@heroicons/react/24/outline/XCircleIcon';
import Layout from '../components/Layout';
import ProductItem from '../components/ProductItem';
import Product from '../models/Product';
import db from '../utils/db';
import { Store } from '../utils/Store';
import { SITE_URL } from '../utils/site';

const PAGE_SIZE = 24;
const MAX_PAGE = 500;

const prices = [
  { name: 'ETB 1 to 50', value: '1-50' },
  { name: 'ETB 51 to 200', value: '51-200' },
  { name: 'ETB 201 to 1000', value: '201-1000' },
  { name: 'Above ETB 1000', value: '>1000' },
];

// router.query values can be arrays (?a=1&a=2): only accept plain strings
const one = (v, fallback) => (typeof v === 'string' && v ? v : fallback);

export default function Search(props) {
  const router = useRouter();

  const query = one(router.query.query, 'all');
  const category = one(router.query.category, 'all');
  const brand = one(router.query.brand, 'all');
  const price = one(router.query.price, 'all');
  const sort = one(router.query.sort, 'featured');

  const { products, countProducts, categories, brands, page, pages } = props;

  // Change one filter, keep the others, and go back to page 1
  const filterSearch = (changes) => {
    const next = { ...router.query, ...changes };
    delete next.page;
    router.push({ pathname: router.pathname, query: next });
  };
  const categoryHandler = (e) => filterSearch({ category: e.target.value });
  const brandHandler = (e) => filterSearch({ brand: e.target.value });
  const sortHandler = (e) => filterSearch({ sort: e.target.value });
  const priceHandler = (e) => filterSearch({ price: e.target.value });

  const pageHref = (p) => ({
    pathname: router.pathname,
    query: { ...router.query, page: p },
  });

  const { state, dispatch } = useContext(Store);
  const addToCartHandler = async (product) => {
    try {
      const existItem = state.cart.cartItems.find((x) => x._id === product._id);
      const quantity = existItem ? existItem.quantity + 1 : 1;

      // Live stock and price come from the API, not from the (cached) page
      const { data } = await axios.get(`/api/products/${product._id}`);
      if (!data || (!data.bulky && data.countInStock < quantity)) {
        toast.error('Sorry. Product is out of stock');
        return;
      }
      dispatch({
        type: 'CART_ADD_ITEM',
        payload: {
          _id: product._id,
          slug: product.slug,
          name: product.name,
          nameAm: product.nameAm || '',
          price: data.price,
          image: Array.isArray(product.image) ? product.image.slice(0, 1) : [], // small cookie
          countInStock: data.countInStock,
          bulky: data.bulky === true,
          quantity,
        },
      });
      router.push('/cart');
    } catch (err) {
      toast.error('Could not add to cart. Please try again.');
    }
  };

  const activeCategory = category !== 'all' ? category : '';
  const seoTitle = activeCategory
    ? `${activeCategory} in Ethiopia`
    : 'Shop Ethiopian Handcrafts & Household Products';
  const seoDescription = activeCategory
    ? `Explore ${activeCategory} at Bazaar, Ethiopia's online store. Fair prices in ETB and delivery arranged in Addis Ababa.`
    : "Browse Bazaar's full catalog of Ethiopian handcrafts, souvenirs and household essentials. Fair prices in ETB.";
  const canonical = activeCategory
    ? `${SITE_URL}/search?category=${encodeURIComponent(activeCategory)}`
    : `${SITE_URL}/search`;
  const hasTextQuery = query !== 'all' && query !== '';

  const hasFilters = hasTextQuery || category !== 'all' || brand !== 'all' || price !== 'all';

  return (
    <Layout>
      <DefaultSeo
        title={seoTitle}
        description={seoDescription}
        canonical={canonical}
        noindex={hasTextQuery} // internal search-result pages should not be indexed
        openGraph={{
          url: canonical,
          title: seoTitle,
          description: seoDescription,
          site_name: 'Bazaar',
        }}
        additionalMetaTags={[
          {
            name: 'google-site-verification',
            content: 'LQcA8czKq5n5r2DX8Guc5WMUllIzRZQU3q2JA3ywvII',
          },
        ]}
      />
      <div className="grid md:grid-cols-4 md:gap-5">
        <div>
          <div className="my-3 w-full">
            <h2>Categories</h2>
            <select className="w-full" value={category} onChange={categoryHandler}>
              <option value="all">All</option>
              {categories &&
                categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
            </select>
          </div>
          <div className="mb-3">
            <h2>Brands</h2>
            <select className="w-full" value={brand} onChange={brandHandler}>
              <option value="all">All</option>
              {brands &&
                brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
            </select>
          </div>
          <div className="mb-3">
            <h2>Prices</h2>
            <select className="w-full" value={price} onChange={priceHandler}>
              <option value="all">All</option>
              {prices.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="md:col-span-3">
          <div>
            Sort by{' '}
            <select value={sort} onChange={sortHandler}>
              <option value="featured">Featured</option>
              <option value="lowest">Price: Low to High</option>
              <option value="highest">Price: High to Low</option>
              <option value="newest">Newest Arrivals</option>
            </select>
          </div>
          <div className="mb-2 flex items-center justify-between border-b-2 pb-2">
            <div className="flex items-center">
              {products.length === 0 ? 'No' : countProducts} Results
              {hasTextQuery && ' : ' + query}
              {category !== 'all' && ' : ' + category}
              {brand !== 'all' && ' : ' + brand}
              {price !== 'all' && ' : Price ' + price}
              &nbsp;
              {hasFilters ? (
                <button onClick={() => router.push('/search')} aria-label="Clear filters">
                  <XCircleIcon className="h-5 w-5" />
                </button>
              ) : null}
            </div>
          </div>
          <div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3  ">
              {products.map((product) => (
                <ProductItem
                  key={product._id}
                  product={product}
                  addToCartHandler={addToCartHandler}
                />
              ))}
            </div>
            {pages > 1 && (
              <nav className="mt-6 flex items-center justify-center gap-6" aria-label="Pagination">
                {page > 1 ? <Link href={pageHref(page - 1)}>&larr; Previous</Link> : <span />}
                <span>
                  Page {page} of {pages}
                </span>
                {page < pages ? <Link href={pageHref(page + 1)}>Next &rarr;</Link> : <span />}
              </nav>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}

// ---------- server side ----------

const str = (v, max = 100) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function parsePrice(v) {
  if (v === '>1000') return { $gt: 1000 };
  const m = /^(\d+)-(\d+)$/.exec(v);
  return m ? { $gte: Number(m[1]), $lte: Number(m[2]) } : null;
}

function buildFilters(query) {
  const searchQuery = str(query.query, 80);
  const category = str(query.category);
  const brand = str(query.brand);
  const price = parsePrice(str(query.price, 20));
  return {
    ...(searchQuery && searchQuery !== 'all'
      ? {
          $or: [
            { name: { $regex: escapeRegex(searchQuery), $options: 'i' } },
            { nameAm: { $regex: escapeRegex(searchQuery), $options: 'i' } },
          ],
        }
      : {}),
    ...(category && category !== 'all' ? { category } : {}),
    ...(brand && brand !== 'all' ? { brand } : {}),
    ...(price ? { price } : {}),
  };
}

// _id is a tie-breaker so pages never repeat or skip products
const SORTS = {
  featured: { sortOrder: 1, createdAt: -1, _id: -1 }, // the order you set in Admin > Products
  newest: { createdAt: -1, _id: -1 },
  lowest: { price: 1, _id: 1 },
  highest: { price: -1, _id: -1 },
};

export async function getServerSideProps({ query, res }) {
  const filters = buildFilters(query);
  const sort = SORTS[str(query.sort, 20)] || SORTS.featured;
  const requestedPage = Math.min(Math.max(parseInt(str(query.page, 6), 10) || 1, 1), MAX_PAGE);

  await db.connect();
  const [categories, brands, countProducts] = await Promise.all([
    Product.distinct('category'),
    Product.distinct('brand'),
    Product.countDocuments(filters),
  ]);

  const pages = Math.max(Math.ceil(countProducts / PAGE_SIZE), 1);
  const page = Math.min(requestedPage, pages);

  const productDocs = await Product.find(
    filters,
    'name nameAm slug category brand price image countInStock bulky createdAt updatedAt'
  )
    .sort(sort)
    .skip((page - 1) * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .lean();

  // Fresh for 60 s on Vercel's CDN, then served stale for 5 min while it refreshes
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');

  return {
    props: {
      products: productDocs.map(db.convertDocToObj),
      countProducts,
      page,
      pages,
      categories: categories.filter(Boolean).sort(),
      brands: brands.filter(Boolean).sort(),
    },
  };
}