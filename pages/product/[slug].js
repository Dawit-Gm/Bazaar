{/*import axios from 'axios';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';
import React, { useState, useContext } from 'react';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import Product from '../../models/Product';
import db from '../../utils/db';
import { Store } from '../../utils/Store';

import '@fortawesome/fontawesome-free/css/all.css';
import { BsPhoneVibrate } from 'react-icons/bs';
//import Head from 'next/head';
import { JsonLd } from 'react-schemaorg';
import { DefaultSeo } from 'next-seo';

// Helper function to split name into English and Amharic parts
const splitBilingualName = (name) => {
  const englishPart = name.match(/[\p{Script=Latin}\d\s!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~]/gu)?.join('')?.trim() || '';
  const amharicPart = name.match(/[\p{Script=Ethiopic}\d\s!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~]/gu)?.join('')?.trim() || '';
  return { englishPart, amharicPart };
};

export default function ProductScreen(props) {
  const { product } = props;

  const { englishPart, amharicPart } = splitBilingualName(product.name);

  let mainImage = product.image[0];  
  let images = product.image.filter(img => img !== mainImage);

  const [currentMainImage, setMainImage] = useState(mainImage);
  const [currentImages, setImages] = useState(images);
 
  const { state, dispatch } = useContext(Store);
  const router = useRouter();
  if (!product) {
    return <Layout title="Produt Not Found">Produt Not Found</Layout>;
  }

  const addToCartHandler = async () => {
    const existItem = state.cart.cartItems.find((x) => x.slug === product.slug);
    const quantity = existItem ? existItem.quantity + 1 : 1;
    const { data } = await axios.get(`/api/products/${product._id}`);


    if (data.countInStock < quantity) {
      return toast.error('Sorry. Product is out of stock');
    }
    
    dispatch({ type: 'CART_ADD_ITEM', payload: { ...product, quantity } });
    router.push('/cart');
    };

       

  return (
    <Layout title={product.name}>
      <DefaultSeo
        title={product ? `${product.name} in Ethiopia`: 'Plastic Products in Ethiopia'}
        description={product.description}
        canonical={`https://bazaar.et/products/${product.slug}`}
        openGraph={{
           url: `https://bazaar.et/products/${product.slug}`,
           title: product ? `${product.name} in Ethiopia` : 'Plastic Products in Ethiopia',
           description: product.description,
           site_name: 'Bazaar',
          }}
        additionalMetaTags={[
          {
             name: 'keywords',
             content: product?.tags ? product.tags.join(', ') : '',
           },
           {
           name: 'google-site-verification',
           content: 'LQcA8czKq5n5r2DX8Guc5WMUllIzRZQU3q2JA3ywvII' 
           },
         ]}  
          />
          <JsonLd
              itemScope
              itemType="http://schema.org/WebPage"
              itemProp="mainEntity"
              itemID="https://bazaar.et/"
              url={`https://bazaar.et/products/${product.slug}`}
          />
      <div className="mt-0 mb-3">
        <Link href="/">Back to Products</Link>
      </div>
      <div className="grid md:grid-cols-2 md:gap-5">
        <div className="md:col-span-1 ">
         <Image
            src={currentMainImage}
            alt={product.name}
            width={650}
            height={450}
            sizes="100vw"
          ></Image> 

      <div style={{ display: 'flex' }}>
       {currentImages.map((img, index) => (
       <Image
        key={index}
        src={img}
        alt={product.name}
        width={90}
        height={90} 
        sizes="100vw"
        onClick={() => {
          setMainImage(img);
          setImages(product.image.filter(image => image !== img));
        }}
        style={{ marginTop:'5px', margin:'2px', cursor: 'pointer'}}
      />
      ))}
       
     </div>
      </div>
        <div style={{ marginTop:'5px', marginLeft:'0px'}}>
          <ul>
            <li>
              {englishPart && (
              <h1 className="text-lg" style={{ margin: 0 }}>{englishPart}</h1>
               )}
              {amharicPart && (
                <p style={{ margin: '0 0 0 0', fontSize: '1.125rem', color: '#374151' }}>{amharicPart}</p>
               )}
           </li>
            <div>Price:&nbsp;&nbsp;ETB&nbsp;{product.price}</div>
            <li>Category: {product.category}</li>         
            <li>Brand: {product.brand}</li>  
            <li>
              Location: {product.location}
            </li>
            <li>
             Status: {product.countInStock > 0 ? 'In stock' : 'Unavailable'}
            </li>
            
            <li>Description: {product.description}</li>
         </ul>
          <div style={{display: 'flex'}}>
            <button
                className="primary-button"
                onClick={addToCartHandler}
              >
                Add to cart
              </button> 

              <a href="tel:0977757992" className="primary-button">
                <span style={{display: 'flex', alignItems: 'center',}}>
                <BsPhoneVibrate size={28} />
                <span style={{marginLeft: '10px'}}>0977757992</span> 
                </span>
              </a>
           </div>        
          </div>       
        </div> 
    </Layout>
    );
  }

export async function getServerSideProps(context) {
  const { params } = context;
  const { slug } = params;

  await db.connect();
  const product = await Product.findOne({ slug }).lean();
  await db.disconnect();
  return {
    props: {
      product: product ? db.convertDocToObj(product) : null,
    },
  };
}*/}

// Destination in: pages/product/[slug].js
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

import '@fortawesome/fontawesome-free/css/all.css';
import { BsPhoneVibrate } from 'react-icons/bs';
import { DefaultSeo } from 'next-seo';

// Use ONE host everywhere: the one your domain redirects to (bazaar.et or www.bazaar.et).
// Keep it identical to `siteUrl` in next-sitemap.config.js.
const SITE_URL = 'https://bazaar.et';

// Helper function to split name into English and Amharic parts
const splitBilingualName = (name) => {
  const englishPart = name.match(/[\p{Script=Latin}\d\s!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~]/gu)?.join('')?.trim() || '';
  const amharicPart = name.match(/[\p{Script=Ethiopic}\d\s!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~]/gu)?.join('')?.trim() || '';
  return { englishPart, amharicPart };
};

export default function ProductScreen({ product }) {
  // `product` is never null here: getServerSideProps returns notFound (a real 404) instead.
  const { englishPart, amharicPart } = splitBilingualName(product.name);

  const allImages = Array.isArray(product.image) ? product.image.filter(Boolean) : [];
  const [currentMainImage, setMainImage] = useState(allImages[0] || null);
  const [currentImages, setImages] = useState(allImages.slice(1));

  const { state, dispatch } = useContext(Store);
  const router = useRouter();

  const canonical = `${SITE_URL}/product/${encodeURIComponent(product.slug)}`;
  const inStock = product.countInStock > 0;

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
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  const addToCartHandler = async () => {
    try {
      const existItem = state.cart.cartItems.find((x) => x.slug === product.slug);
      const quantity = existItem ? existItem.quantity + 1 : 1;

      // Live stock and price come from the API, because this page may be cached for a minute or so.
      const { data } = await axios.get(`/api/products/${product._id}`);
      if (!data || data.countInStock < quantity) {
        return toast.error('Sorry. Product is out of stock');
      }

      dispatch({
        type: 'CART_ADD_ITEM',
        payload: {
          _id: product._id,
          slug: product.slug,
          name: product.name,
          price: data.price,
          image: allImages.slice(0, 1), // keep the cart cookie small (4 KB limit)
          countInStock: data.countInStock,
          quantity,
        },
      });
      router.push('/cart');
    } catch (err) {
      toast.error('Could not add to cart. Please try again.');
    }
  };

  return (
    <Layout title={product.name}>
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
        <Link href="/">Back to Products</Link>
      </div>
      <div className="grid md:grid-cols-2 md:gap-5">
        <div className="md:col-span-1 ">
          {currentMainImage && (
            <Image
              src={currentMainImage}
              alt={product.name}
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
                alt={product.name}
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
              {englishPart && (
                <h1 className="text-lg" style={{ margin: 0 }}>{englishPart}</h1>
              )}
              {amharicPart && (
                <p style={{ margin: '0 0 0 0', fontSize: '1.125rem', color: '#374151' }}>{amharicPart}</p>
              )}
            </li>
            <li>Price:&nbsp;&nbsp;ETB&nbsp;{product.price}</li>
            <li>Category: {product.category}</li>
            <li>Brand: {product.brand}</li>
            <li>Location: {product.location}</li>
            <li>Status: {inStock ? 'In stock' : 'Unavailable'}</li>
            <li>Description: {product.description}</li>
          </ul>
          <div style={{ display: 'flex' }}>
            <button className="primary-button" onClick={addToCartHandler}>
              Add to cart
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

