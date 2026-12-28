// Destination in : pages/index.js  (replaces the whole file)
import React, { useContext } from 'react';
import Layout from '../components/Layout';
import ProductItem from '../components/ProductItem';
import { Store } from '../utils/Store';
import axios from 'axios';
import db from '../utils/db';
import Product from '../models/Product';
import { toast } from 'react-toastify';
import { DefaultSeo } from 'next-seo';
import { JsonLd } from 'react-schemaorg';
import Image from 'next/image';
import Link from 'next/link';
import 'react-responsive-carousel/lib/styles/carousel.min.css';
import { Carousel } from 'react-responsive-carousel';

export default function Home({ products, categories }) {
  const { state, dispatch } = useContext(Store);
  const { cart } = state;
 

  const addToCartHandler = async (product) => {
    const existItem = cart.cartItems.find((x) => x.slug === product.slug);
    const quantity = existItem ? existItem.quantity + 1 : 1;
    const { data } = await axios.get(`/api/products/${product._id}`);

    if (!data.bulky && data.countInStock < quantity) {
      return toast.error('Sorry. Product is out of stock');
    }
    dispatch({ type: 'CART_ADD_ITEM', payload: { ...product, quantity } });
    toast.success('Product added to the cart');
  };

  const imageUrls = [
      'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1798188827/image_65c6cce6_kn4kxl.jpg',
      'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1719910428/plastic_products_hdzp3p.jpg',
      'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1798188826/image_992f157c_aw7dwa.jpg',
      'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1798188826/image_ce957db4_ywu2td.jpg',
      'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1798188827/image_e2ac4b37_flhqsx.jpg',
      'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1798188828/image_d67e4a96_vmjx0r.jpg',
      'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1798188828/image_f50c58f6_dhcknr.jpg',
     'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1798188829/image_9aabdd89_ov9fad.jpg',
     'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1798188829/image_91b5179d_uczebq.jpg',
    
  ];

  return (
    <Layout>
    
      <DefaultSeo
title="Bazaar — Ethiopian Handcrafts, Souvenirs & Household Essentials"
titleTemplate="%s | Bazaar.et"
description="Shop authentic Ethiopian souvenirs and handicrafts — wood & leather crafts, metalwork, religious artifacts, beaded work — plus everyday household essentials and women's products. Fair prices in ETB, delivery in Addis Ababa."
canonical="https://www.bazaar.et/"
openGraph={{
url: 'https://www.bazaar.et/',
title: 'Bazaar — Ethiopian Handcrafts, Souvenirs & Household Essentials',
description:
"Shop authentic Ethiopian souvenirs and handicrafts — wood & leather crafts, metalwork, religious artifacts — plus household essentials. ETB prices, delivery in Addis Ababa.",
images: imageUrls.map((url) => ({ url })),
site_name: 'Bazaar',
}}
additionalLinkTags={[
{
rel: 'icon',
href: '/favicon.ico',
},
]}
additionalMetaTags={[
{
name: 'google-site-verification',
content: 'LQcA8czKq5n5r2DX8Guc5WMUllIzRZQU3q2JA3ywvII',
},
]}
/>
      <JsonLd
        itemScope
        itemType="http://schema.org/WebPage"
        itemProp="mainEntity"
        itemID="https://www.bazaar.et/"
        url="https://www.bazaar.et/"
      />
      <h1 className="sr-only">Bazaar: Ethiopian handcrafts, souvenirs and household essentials</h1>

      {/* Banner: no gap above or below the picture. Phones: full width, height set by the aspect-[3/1] value
         on the line marked PHONE HEIGHT below (131 px on an iPhone 16). Smaller first number = taller:
         aspect-[4/1] 98 px, aspect-[7/2] 112 px, aspect-[3/1] 131 px, aspect-[5/2] 157 px.
         Tablet and desktop: natural height, desktop width limited by lg:max-w-[900px].
         A blurred copy of the picture fills the desktop sides. */}
      <section aria-label="Featured" className="mb-4 overflow-hidden rounded-lg bg-sand">
        <Carousel
          showThumbs={false}
          autoPlay
          infiniteLoop
          interval={6000}
          showStatus={false}
          stopOnHover
          emulateTouch
          renderIndicator={(onClick, isSelected, index, label) => (
            <li
              key={index}
              style={{ display: 'inline-block', margin: '0 5px' }}
            >
              <button
                type="button"
                onClick={onClick}
                aria-label={`${label} ${index + 1}`}
                aria-current={isSelected}
                style={{
                  display: 'block',
                  width: isSelected ? 22 : 9,
                  height: 9,
                  padding: 0,
                  border: 0,
                  borderRadius: 9,
                  cursor: 'pointer',
                  background: '#fff',
                  opacity: isSelected ? 1 : 0.65,
                  boxShadow: '0 0 0 1.5px rgba(28,25,23,0.45)',
                  transition: 'width .2s',
                }}
              />
            </li>
          )}
        >
          {imageUrls.map((imageUrl, index) => (
            <div key={imageUrl} className="relative">
              {/* blurred backdrop, only visible beside the picture on wide screens (decorative) */}
              <Image
                src={imageUrl}
                alt=""
                aria-hidden="true"
                fill
                sizes="100vw"
                className="scale-110 object-cover opacity-70 blur-2xl"
              />
              {/* PHONE HEIGHT: change aspect-[3/1] on the next line; object-contain below = never crops (use object-cover to fill instead and crop the sides) */}
              <div className="relative mx-auto aspect-[3/1] w-full sm:aspect-auto lg:max-w-[900px]">
                <Image
                  src={imageUrl}
                  alt={`Bazaar: Ethiopian crafts and household products, banner ${index + 1}`}
                  width={1200}
                  height={600}
                  sizes="(min-width: 1024px) 900px, 100vw"
                  className="block h-full w-full object-contain sm:h-auto"
                  priority={index === 0}
                />
              </div>
            </div>
          ))}
        </Carousel>
      </section>
        
      <div id="grid-container">
        <div className="grid md:grid-cols-4 md:gap-5">
          {/* Categories Sidebar - Hidden on mobile, visible on md+ */}
          <div className="hidden self-start rounded-lg border border-line bg-white p-4 md:col-span-1 md:block">
            
            <nav className="space-y-2">
             
              {categories.map((category) => (
                <Link
                  key={category}
                  href={`/search?category=${encodeURIComponent(category)}`}
                  className="block rounded px-4 py-3 text-sm transition-colors hover:bg-sand"
                >
                  {category}
                </Link>
              ))}
            </nav>
          </div>

          {/* Products Grid - Full width on mobile, 75% on desktop */}
          <div className="md:col-span-3">
            <div className="grid grid-cols-1 xxs:grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {products.map((product) => (
                <ProductItem
                  key={product.slug}
                  product={product}
                  addToCartHandler={addToCartHandler}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

export async function getServerSideProps() {
  await db.connect();
  const products = await Product.find().sort({ sortOrder: 1, createdAt: -1, _id: -1 }).lean();
  const categories = await Product.distinct('category');
  await db.disconnect();

  return {
    props: {
      products: products.map(db.convertDocToObj),
      categories,
    },
  };
}