// Destination in : components/ProductItem.js  (replaces the whole file)
//
// Product card used on the home and search pages. Same props as before: { product, addToCartHandler }.
import Link from 'next/link';
import React from 'react';
import Image from 'next/image';
import { PlusIcon } from '@heroicons/react/24/outline';
import { useT, formatPrice, productNames } from '../utils/i18n';

// "New" = added in the last 30 days. Read once when the module loads (not on every render),
// so server and browser agree.
const NEW_SINCE = Date.now() - 30 * 24 * 60 * 60 * 1000;

export default function ProductItem({ product, addToCartHandler }) {
  const { t, locale } = useT();
  const { title, subtitle } = productNames(product, locale);
  const href = `/product/${product.slug}`;
  const image = Array.isArray(product.image) ? product.image[0] : product.image;
  const stock = Number(product.countInStock) || 0;
  const onRequest = stock <= 0; // still orderable: we get it for the customer and call to confirm
  const lowStock = !onRequest && stock <= 3;
  const created = product.createdAt ? new Date(product.createdAt).getTime() : 0;
  const isNew = created > NEW_SINCE;

  return (
    <div className="group">
      <div className="relative aspect-[4/5] overflow-hidden rounded bg-sand">
        <Link href={href} aria-label={title} className="block h-full w-full">
          {image ? (
            <Image
              src={image}
              alt={title}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              className={`object-cover transition-transform duration-500 group-hover:scale-105 ${
                ''
              }`}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center font-serif text-4xl text-stone">
              {(title || 'B').charAt(0)}
            </span>
          )}
        </Link>

        <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
          {onRequest && (
            <span className="rounded bg-ink px-2 py-1 text-[0.6875rem] font-medium uppercase tracking-wider text-ivory">
              {t('product.onRequestShort')}
            </span>
          )}
          {!onRequest && isNew && (
            <span className="rounded bg-clay px-2 py-1 text-[0.6875rem] font-medium uppercase tracking-wider text-white">
              {t('product.isNew')}
            </span>
          )}
          {lowStock && (
            <span className="rounded bg-white px-2 py-1 text-[0.6875rem] font-medium text-ink">
              {t('product.onlyLeft', { count: stock })}
            </span>
          )}
        </div>

        {(
          <button
            type="button"
            onClick={() => addToCartHandler(product)}
            className="absolute inset-x-2 bottom-2 hidden items-center justify-center gap-1.5 rounded bg-ivory/95 py-2.5 text-sm font-medium text-ink transition hover:bg-ink hover:text-ivory focus-visible:opacity-100 md:inline-flex md:translate-y-1 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100"
          >
            <PlusIcon className="h-4 w-4" />
            {t('product.quickAdd')}
          </button>
        )}
      </div>

      <div className="mt-3">
        <Link href={href} className="block">
          <h3 className="line-clamp-2 font-serif text-base leading-snug">{title}</h3>
          {subtitle && <p className="mt-0.5 truncate text-sm text-stone">{subtitle}</p>}
        </Link>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <p className="text-sm font-medium tabular-nums">{formatPrice(product.price, locale)}</p>
          {/* Phones have no hover, and a bar on top of the photo hid the product. So on phones the
              add button is a small round "+" next to the price, outside the picture. */}
          <button
            type="button"
            onClick={() => addToCartHandler(product)}
            aria-label={`${t('product.quickAdd')}: ${title}`}
            className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-full border border-ink text-ink transition hover:bg-ink hover:text-ivory md:hidden"
          >
            <PlusIcon className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}