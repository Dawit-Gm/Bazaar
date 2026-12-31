// Destination in : components/CartDrawer.js  (replaces the whole file)
//
// Slide-in cart opened from the header. It reads and writes the same cart state as the cart page
// (utils/Store.js, same actions, same live stock check through /api/products/[id]); it only
// changes how the cart is shown. Sending the order request still happens on /cart.
import React, { useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import axios from 'axios';
import { toast } from 'react-toastify';
import { XMarkIcon, MinusIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import { Store } from '../utils/Store';
import { useT, formatPrice, productNames } from '../utils/i18n';

// Same limit as MAX_QTY in pages/api/orders/index.js
const MAX_QTY = 10000;

// Quantity box: type any number (up to MAX_QTY); it is saved when you leave the box or press Enter.
// The parent gives it a `key` that changes with the saved quantity, so it restarts after a save.
function QtyInput({ value, disabled, onCommit }) {
  const [text, setText] = useState(String(value));
  const commit = () => {
    const n = Math.floor(Number(text));
    if (!Number.isFinite(n) || n < 1) {
      setText(String(value));
      return;
    }
    const q = Math.min(n, MAX_QTY);
    setText(String(q));
    if (q !== value) onCommit(q);
  };
  return (
    <input
      type="number"
      inputMode="numeric"
      min="1"
      max={MAX_QTY}
      value={text}
      disabled={disabled}
      aria-label="Quantity"
      className="!min-h-0 !w-16 !rounded-none !border-0 !px-1 !py-2 text-center text-sm tabular-nums !shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      onChange={(e) => setText(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

export default function CartDrawer({ open, onClose }) {
  const { state, dispatch } = useContext(Store);
  const { t, locale } = useT();
  const { cartItems } = state.cart;
  const [busySlug, setBusySlug] = useState(null);
  const closeRef = useRef(null);

  // Escape closes, the page behind does not scroll, focus moves into the drawer
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const count = cartItems.reduce((a, c) => a + c.quantity, 0);
  const subtotal = cartItems.reduce((a, c) => a + c.quantity * c.price, 0);

  const changeQty = async (item, quantity) => {
    if (quantity < 1 || busySlug) return;
    setBusySlug(item.slug);
    try {
      const { data } = await axios.get(`/api/products/${item._id}`);
      if (!data) {
        toast.error(t('cart.updateFailed'));
        return;
      }
      dispatch({
        type: 'CART_ADD_ITEM',
        payload: { ...item, quantity, price: data.price, countInStock: data.countInStock },
      });
    } catch (err) {
      toast.error(t('cart.updateFailed'));
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 animate-fade-in bg-ink/40" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t('cart.title')}
        className="absolute right-0 top-0 flex h-full w-full max-w-md animate-drawer-in flex-col bg-ivory shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-xl">
            {t('cart.title')}
            {count > 0 ? ` (${count})` : ''}
          </h2>
          <button ref={closeRef} onClick={onClose} aria-label={t('cart.close')} className="rounded p-1 hover:bg-sand">
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <p className="font-serif text-xl">{t('cart.empty')}</p>
            <p className="text-sm text-stone">{t('cart.emptyHint')}</p>
            <Link href="/search" onClick={onClose} className="btn-primary">
              {t('cart.shop')}
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
              {cartItems.map((item) => {
                const max = MAX_QTY; // customers may order more than we hold; we call to confirm
                const itemName = productNames(item, locale).title;
                return (
                  <li key={item.slug} className="flex gap-4 py-4">
                    <Link
                      href={`/product/${item.slug}`}
                      onClick={onClose}
                      className="relative block h-24 w-20 flex-none overflow-hidden rounded bg-sand"
                    >
                      {item.image?.[0] && (
                        <Image src={item.image[0]} alt={itemName} fill sizes="80px" className="object-cover" />
                      )}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <Link href={`/product/${item.slug}`} onClick={onClose} className="line-clamp-2 font-serif leading-snug">
                        {itemName}
                      </Link>
                      <p className="mt-1 text-sm tabular-nums text-stone">{formatPrice(item.price, locale)}</p>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="inline-flex items-center rounded border border-stone">
                          <button
                            aria-label={t('cart.decrease')}
                            disabled={item.quantity <= 1 || busySlug === item.slug}
                            onClick={() => changeQty(item, item.quantity - 1)}
                            className="p-2 disabled:opacity-40"
                          >
                            <MinusIcon className="h-4 w-4" />
                          </button>
                          <QtyInput
                            key={`${item._id}-${item.quantity}`}
                            value={item.quantity}
                            disabled={busySlug === item.slug}
                            onCommit={(q) => changeQty(item, q)}
                          />
                          <button
                            aria-label={t('cart.increase')}
                            disabled={item.quantity >= max || busySlug === item.slug}
                            onClick={() => changeQty(item, item.quantity + 1)}
                            className="p-2 disabled:opacity-40"
                          >
                            <PlusIcon className="h-4 w-4" />
                          </button>
                        </div>
                        <button
                          aria-label={t('cart.remove', { name: itemName })}
                          onClick={() => dispatch({ type: 'CART_REMOVE_ITEM', payload: item })}
                          className="p-2 text-stone hover:text-danger"
                        >
                          <TrashIcon className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-line bg-white px-5 py-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-stone">{t('cart.subtotal')}</span>
                <span className="font-serif text-xl tabular-nums">{formatPrice(subtotal, locale)}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone">{t('cart.note')}</p>
              <Link href="/cart" onClick={onClose} className="btn-primary mt-4 w-full">
                {t('cart.review')}
              </Link>
              <button onClick={onClose} className="btn-secondary mt-2 w-full">
                {t('cart.continue')}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}