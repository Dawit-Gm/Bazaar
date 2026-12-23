// Destination in : components/ProductItem.js  (replaces the whole file)
//
// Product card used on the home and search pages. Same props as before: { product, addToCartHandler }.
import Link from 'next/link';
import React from 'react';
import Image from 'next/image';
import { PlusIcon } from '@heroicons/react/24/outline';
import { formatNumber } from '../utils/format';

// Split a bilingual name ("Beaded tray ... ትሪ") into its English and Amharic parts
const splitBilingualName = (name = '') => {
  const englishPart =
    name.match(/[\p{Script=Latin}\d\s!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~]/gu)?.join('')?.trim() || '';
  const amharicPart =
    name.match(/[\p{Script=Ethiopic}\d\s!"#$%&'()*+,-./:;<=>?@[\]^_`{|}~]/gu)?.join('')?.trim() || '';
  return { englishPart, amharicPart };
};

// "New" = added in the last 30 days. Read once when the module loads (not on every render),
// so server and browser agree.
const NEW_SINCE = Date.now() - 30 * 24 * 60 * 60 * 1000;

export default function ProductItem({ product, addToCartHandler }) {
  const { englishPart, amharicPart } = splitBilingualName(product.name);
  const href = `/product/${product.slug}`;
  const image = Array.isArray(product.image) ? product.image[0] : product.image;
  const stock = Number(product.countInStock) || 0;
  const soldOut = stock <= 0;
  const lowStock = !soldOut && stock <= 3;
  const created = product.createdAt ? new Date(product.createdAt).getTime() : 0;
  const isNew = created > NEW_SINCE;

  return (
    <div className="group">
      <div className="relative aspect-[4/5] overflow-hidden rounded bg-sand">
        <Link href={href} aria-label={product.name} className="block h-full w-full">
          {image ? (
            <Image
              src={image}
              alt={product.name}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              className={`object-cover transition-transform duration-500 group-hover:scale-105 ${
                soldOut ? 'opacity-60' : ''
              }`}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center font-serif text-4xl text-stone">
              {(englishPart || product.name || 'B').charAt(0)}
            </span>
          )}
        </Link>

        <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
          {soldOut && (
            <span className="rounded bg-ink px-2 py-1 text-[0.6875rem] font-medium uppercase tracking-wider text-ivory">
              Sold out
            </span>
          )}
          {!soldOut && isNew && (
            <span className="rounded bg-clay px-2 py-1 text-[0.6875rem] font-medium uppercase tracking-wider text-white">
              New
            </span>
          )}
          {lowStock && (
            <span className="rounded bg-white px-2 py-1 text-[0.6875rem] font-medium text-ink">Only {stock} left</span>
          )}
        </div>

        {!soldOut && (
          <button
            type="button"
            onClick={() => addToCartHandler(product)}
            className="absolute inset-x-2 bottom-2 inline-flex items-center justify-center gap-1.5 rounded bg-ivory/95 py-2.5 text-sm font-medium text-ink transition hover:bg-ink hover:text-ivory focus-visible:opacity-100 md:translate-y-1 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100"
          >
            <PlusIcon className="h-4 w-4" />
            Quick add
          </button>
        )}
      </div>

      <div className="mt-3">
        <Link href={href} className="block">
          {englishPart && <h3 className="line-clamp-2 font-serif text-base leading-snug">{englishPart}</h3>}
          {amharicPart && <p className="mt-0.5 truncate text-sm text-stone">{amharicPart}</p>}
        </Link>
        <p className="mt-1.5 text-sm tabular-nums">
          <span className="text-stone">ETB</span> <span className="font-medium">{formatNumber(product.price)}</span>
        </p>
      </div>
    </div>
  );
}