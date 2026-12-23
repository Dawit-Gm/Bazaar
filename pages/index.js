// Destination in: pages/index.js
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

    if (data.countInStock < quantity) {
      return toast.error('Sorry. Product is out of stock');
    }
    dispatch({ type: 'CART_ADD_ITEM', payload: { ...product, quantity } });
    toast.success('Product added to the cart');
  };

  const imageUrls = [

    'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1719910428/plastic_products_hdzp3p.jpg',
    'https://res.cloudinary.com/dxxzqmxu5/image/upload/v1798014230/traditional-ethiopian-handicrafts-souvenirs-sale-260nw-2725277393_ixuoow.webp',
    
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
      <div className="carousel-container" >
        <Carousel
          showThumbs={false}
          autoPlay
          infiniteLoop
          interval={10000}
          showStatus={false}
          showIndicators={false}
          className="custom-carousel"
        >
          {imageUrls.map((imageUrl, index) => (
            <div key={index} className="carousel-item">
              <Image 
              src={imageUrl}
              alt={`Bazaar — Ethiopian crafts and household products, banner ${index + 1}`}
              width={1200}
              height={600}
              layout="responsive"
              />
            </div>
          ))}
        </Carousel>
      </div>

        
      <div id="grid-container">
        <div className="grid md:grid-cols-4 md:gap-5">
          {/* Categories Sidebar - Hidden on mobile, visible on md+ */}
          <div className="hidden md:block md:col-span-1 bg-white p-4 rounded-lg shadow-sm border border-gray-100">
            
            <nav className="space-y-2">
             
              {categories.map((category) => (
                <Link
                  key={category}
                  href={`/search?category=${encodeURIComponent(category)}`}
                  className="block px-4 py-3 rounded-lg transition-colors hover:bg-gray-50 text-gray-700"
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
  const products = await Product.find().lean();
  const categories = await Product.distinct('category');
  await db.disconnect();

  return {
    props: {
      products: products.map(db.convertDocToObj),
      categories,
    },
  };
}