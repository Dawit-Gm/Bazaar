// Destination in : pages/product/[slug].js  (replaces the whole file)
import axios from 'axios';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';
import React, { useState, useContext } from 'react';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import Product from '../../models/Product';
import db from '../../utils/db';
import { Store } from '../../utils/Store';
import { useT, formatPrice, productNames, productDescription } from '../../utils/i18n';
import { SITE_URL } from '../../utils/site';

import '@fortawesome/fontawesome-free/css/all.css';
import { BsPhoneVibrate } from 'react-icons/bs';
import { DefaultSeo } from 'next-seo';


export default function ProductScreen({ product }) {
  // `product` is never null here: getServerSideProps returns notFound (a real 404) instead.
  const { t, locale } = useT();
  const { title, subtitle } = productNames(product, locale);

  const allImages = Array.isArray(product.image) ? product.image.filter(Boolean) : [];
  const [currentMainImage, setMainImage] = useState(allImages[0] || null);
  const [currentImages, setImages] = useState(allImages.slice(1));

  const { state, dispatch } = useContext(Store);
  const router = useRouter();

  const canonical = `${SITE_URL}/product/${encodeURIComponent(product.slug)}`;
  const inStock = product.countInStock > 0;
  const orderable = inStock || product.bulky === true; // bulky items can be ordered without stock

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    sku: product.slug,
    url: canonical,
    ...(allImages.length ? { image: allImages } : {}),
    ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
    offers: {
      '@type': 'Offer',
      url: canonical,
      priceCurrency: 'ETB',
      price: Number(product.price),
      availability: inStock
        ? 'https://schema.org/InStock'
        : product.bulky === true
        ? 'https://schema.org/BackOrder'
        : 'https://schema.org/OutOfStock',
    },
  };

  const addToCartHandler = async () => {
    try {
      const existItem = state.cart.cartItems.find((x) => x.slug === product.slug);
      const quantity = existItem ? existItem.quantity + 1 : 1;

      // Live stock and price come from the API, because this page may be cached for a minute or so.
      const { data } = await axios.get(`/api/products/${product._id}`);
      if (!data || (!data.bulky && data.countInStock < quantity)) {
        return toast.error('Sorry. Product is out of stock');
      }

      dispatch({
        type: 'CART_ADD_ITEM',
        payload: {
          _id: product._id,
          slug: product.slug,
          name: product.name,
          nameAm: product.nameAm || '',
          price: data.price,
          image: allImages.slice(0, 1), // keep the cart cookie small (4 KB limit)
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

  return (
    <Layout>
      <DefaultSeo
        title={`${product.name} in Ethiopia`}
        description={product.description}
        canonical={canonical}
        openGraph={{
          url: canonical,
          title: `${product.name} in Ethiopia`,
          description: product.description,
          site_name: 'Bazaar',
          ...(allImages.length ? { images: [{ url: allImages[0] }] } : {}),
        }}
        additionalMetaTags={[
          {
            name: 'google-site-verification',
            content: 'LQcA8czKq5n5r2DX8Guc5WMUllIzRZQU3q2JA3ywvII',
          },
        ]}
      />
      <Head>
        <script
          key="product-jsonld"
          type="application/ld+json"
          // "<" is escaped so product text can never close the script tag
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      </Head>

      <div className="mt-0 mb-3">
        <Link href="/">{t('product.back')}</Link>
      </div>
      <div className="grid md:grid-cols-2 md:gap-5">
        <div className="md:col-span-1 ">
          {currentMainImage && (
            <Image
              src={currentMainImage}
              alt={title}
              width={650}
              height={450}
              sizes="100vw"
            ></Image>
          )}

          <div style={{ display: 'flex' }}>
            {currentImages.map((img, index) => (
              <Image
                key={index}
                src={img}
                alt={title}
                width={90}
                height={90}
                sizes="100vw"
                onClick={() => {
                  setMainImage(img);
                  setImages(allImages.filter((image) => image !== img));
                }}
                style={{ marginTop: '5px', margin: '2px', cursor: 'pointer' }}
              />
            ))}
          </div>
        </div>
        <div style={{ marginTop: '5px', marginLeft: '0px' }}>
          <ul>
            <li>
              <h1 className="text-2xl" style={{ margin: 0 }}>{title}</h1>
              {subtitle && <p className="mt-1 text-lg text-stone">{subtitle}</p>}
            </li>
            <li>{t('product.price')}: {formatPrice(product.price, locale)}</li>
            <li>{t('product.category')}: {product.category}</li>
            <li>{t('product.brand')}: {product.brand}</li>
            <li>{t('product.location')}: {product.location}</li>
            <li>{t('product.status')}: {inStock ? t('product.inStock') : orderable ? t('product.onRequest') : t('product.unavailable')}</li>
            {product.bulky === true && <li className="text-sm text-stone">{t('product.bulkNote')}</li>}
            <li>{t('product.description')}: {productDescription(product, locale)}</li>
          </ul>
          <div style={{ display: 'flex' }}>
            <button className="primary-button" onClick={addToCartHandler}>
              {t('product.add')}
            </button>

            <a href="tel:0977757992" className="primary-button">
              <span style={{ display: 'flex', alignItems: 'center' }}>
                <BsPhoneVibrate size={28} />
                <span style={{ marginLeft: '10px' }}>0977757992</span>
              </span>
            </a>
          </div>
        </div>
      </div>
    </Layout>
  );
}

export async function getServerSideProps({ params, res }) {
  const slug = typeof params?.slug === 'string' ? params.slug : '';
  if (!slug) return { notFound: true };

  await db.connect();
  const product = await Product.findOne({ slug }).lean();
  if (!product) return { notFound: true }; // real HTTP 404 for Google and users

  // Let Vercel's CDN serve this page from cache: fresh for 60 s, then served
  // stale for up to 5 more minutes while it refreshes in the background.
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');

  return { props: { product: db.convertDocToObj(product) } };
}