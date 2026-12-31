// Destination in: pages/cart.js  (replaces the whole file)
import Image from 'next/image';
import Link from 'next/link';
import React, { useContext, useEffect, useRef, useState } from 'react';
import XCircleIcon from '@heroicons/react/24/outline/XCircleIcon';
import Layout from '../components/Layout';
import { useLocale, productNames } from '../utils/i18n';
import { Store } from '../utils/Store';// Destination in your repo: pages/cart.js  (replaces the whole file)
import Image from 'next/image';
import Link from 'next/link';
import React, { useContext, useEffect, useRef, useState } from 'react';
import XCircleIcon from '@heroicons/react/24/outline/XCircleIcon';
import Layout from '../components/Layout';
import { useLocale, useT, productNames } from '../utils/i18n';
import { Store } from '../utils/Store';
import dynamic from 'next/dynamic';
import axios from 'axios';
import Cookies from 'js-cookie';
import { useSession } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { getError } from '../utils/error';
import '@fortawesome/fontawesome-free/css/all.css';
import { BsPhoneVibrate } from 'react-icons/bs';

// Same limit as MAX_QTY in pages/api/orders/index.js
const MAX_QTY = 10000;

// Quantity box: type any number (up to MAX_QTY), saved when you leave the box or press Enter.
// `key` on the element makes it restart when the saved quantity changes.
function QtyInput({ value, onCommit }) {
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
      aria-label="Quantity"
      className="w-24 text-right"
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        }
      }}
    />
  );
}

const SHOP_PHONE = '0977757992';
// Same rule as the server: 09xxxxxxxx / 07xxxxxxxx, with an optional 0, 251 or +251 prefix
const PHONE_RE = /^(?:\+?251|0)?[79]\d{8}$/;

const newKey = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

function CartScreen() {
  const locale = useLocale();
  const { t } = useT();
  const { state, dispatch } = useContext(Store);
  const {
    cart: { cartItems },
  } = state;
  const { data: session, status: authStatus } = useSession();

  const [sending, setSending] = useState(false);
  const [placed, setPlaced] = useState(null); // set after a successful request
  const keyRef = useRef(newKey());

  const {
    handleSubmit,
    register,
    setValue,
    formState: { errors },
  } = useForm();

  // Pre-fill the name from the account
  const accountName = session?.user?.name;
  useEffect(() => {
    if (accountName) setValue('name', accountName);
  }, [accountName, setValue]);

  // A different cart gets a new idempotency key. Re-sending the SAME cart (after a lost
  // response, say) keeps its key, so the server returns the existing request instead of
  // creating a second one.
  const cartSignature = cartItems.map((i) => `${i._id}:${i.quantity}`).join('|');
  useEffect(() => {
    keyRef.current = newKey();
  }, [cartSignature]);

  const removeItemHandler = (item) => {
    dispatch({ type: 'CART_REMOVE_ITEM', payload: item });
  };

  const updateCartHandler = async (item, qty) => {
    const quantity = Number(qty);
    try {
      const { data } = await axios.get(`/api/products/${item._id}`);
      if (!data) {
        return toast.error('Could not update the cart. Please try again.');
      }
      dispatch({
        type: 'CART_ADD_ITEM',
        payload: { ...item, quantity, price: data.price, countInStock: data.countInStock },
      });
      toast.success('Product updated in the cart');
    } catch (err) {
      toast.error('Could not update the cart. Please try again.');
    }
  };

  const submitHandler = async (form) => {
    const items = cartItems.filter((i) => i._id).map((i) => ({ productId: i._id, qty: i.quantity }));
    if (items.length === 0) return toast.error('Your cart is empty.');
    if (items.length !== cartItems.length) {
      return toast.error('Some items in your cart are outdated. Please remove them and add them again.');
    }

    setSending(true);
    try {
      const { data } = await axios.post('/api/orders', {
        items,
        customer: {
          name: form.name,
          phone: form.phone,
          city: form.city,
          address: form.address,
          note: form.note,
        },
        idempotencyKey: keyRef.current,
      });
      Cookies.remove('cart');
      dispatch({ type: 'CART_RESET' });
      keyRef.current = newKey();
      setPlaced({ id: data.orderId, itemsPrice: data.itemsPrice, phone: form.phone });
    } catch (err) {
      toast.error(getError(err));
    } finally {
      setSending(false);
    }
  };

  const callButton = (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <a href={`tel:${SHOP_PHONE}`} className="primary-button">
        <span style={{ display: 'flex', alignItems: 'center' }}>
          <BsPhoneVibrate size={28} />
          <span style={{ marginLeft: '10px' }}>{SHOP_PHONE}</span>
        </span>
      </a>
    </div>
  );

  // ---- success screen ----
  if (placed) {
    return (
      <Layout title="Order request sent">
        <div className="mx-auto max-w-screen-md card p-5">
          <h1 className="mb-3 text-xl">Request received</h1>
          <p className="mb-2">
            Reference: <b>#{String(placed.id).slice(-6).toUpperCase()}</b>
          </p>
          <p className="mb-2">
            Items total: <b>ETB&nbsp;{Number(placed.itemsPrice).toLocaleString('en-US')}</b> (delivery price not
            added yet)
          </p>
          <p className="mb-4">
            We will call you on <b>{placed.phone}</b> to confirm the items (and when we can have them, if we need to get
            them), the delivery price and the payment. You decide then.
          </p>
          <div className="mb-4">{callButton}</div>
          <Link href="/search" className="btn-secondary">
            {t('cart.continue')}
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Shopping Cart">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="text-xl">Shopping Cart</h1>
        {cartItems.length > 0 && (
          <Link href="/search" className="text-sm underline underline-offset-4 hover:text-clay">
            &larr; {t('cart.continue')}
          </Link>
        )}
      </div>
      {cartItems.length === 0 ? (
        <div>
          Cart is empty.{' '}
          <Link href="/search" className="underline underline-offset-4">
            {t('cart.shop')}
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-4 md:gap-5">
          <div className="overflow-x-auto md:col-span-3">
            <table className="min-w-full ">
              <thead className="border-b">
                <tr>
                  <th className="p-5 text-left">Item</th>
                  <th className="p-5 text-right">Quantity</th>
                  <th className="p-5 text-right">Price</th>
                  <th className="p-5">Action</th>
                </tr>
              </thead>
              <tbody>
                {cartItems.map((item) => (
                  <tr key={item.slug} className="border-b">
                    <td>
                      <Link href={`/product/${item.slug}`} className="flex items-center">
                        {item.image?.[0] && (
                          <Image
                            src={item.image[0]}
                            alt={productNames(item, locale).title}
                            width={50}
                            height={50}
                            style={{
                              maxWidth: '100%',
                              height: 'auto',
                            }}
                          ></Image>
                        )}
                        {productNames(item, locale).title}
                      </Link>
                    </td>
                    <td className="p-5 text-right">
                      <QtyInput key={`${item._id}-${item.quantity}`} value={item.quantity} onCommit={(q) => updateCartHandler(item, q)} />
                    </td>
                    <td className="p-5 text-right">ETB&nbsp;{item.price}</td>
                    <td className="px-5 py-3 text-center">
                      <button onClick={() => removeItemHandler(item)} aria-label="Remove item" className="rounded p-2 hover:bg-sand">
                        <XCircleIcon className="h-6 w-6"></XCircleIcon>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card p-5">
            <div className="pb-3 text-xl">
              Subtotal ({cartItems.reduce((a, c) => a + c.quantity, 0)}) : ETB&nbsp;&nbsp;
              {cartItems.reduce((a, c) => a + c.quantity * c.price, 0)}
            </div>
            <p className="mb-3 text-sm text-gray-600">
              Delivery is arranged separately. After you send the request we call you to confirm the items, the delivery price and the payment. Nothing is charged now.
            </p>

            {authStatus === 'loading' ? null : authStatus !== 'authenticated' ? (
              <div className="mb-4">
                <Link href="/login?redirect=/cart" className="primary-button block text-center">
                  Sign in to send your order request
                </Link>
              </div>
            ) : (
              <form onSubmit={(e) => handleSubmit(submitHandler)(e)} className="mb-2">
                <div className="mb-2">
                  <label htmlFor="name">Name</label>
                  <input
                    id="name"
                    type="text"
                    className="w-full"
                    {...register('name', {
                      required: 'Please enter your name',
                      minLength: { value: 2, message: 'Please enter your name' },
                      maxLength: { value: 80, message: 'Name is too long' },
                    })}
                  />
                  {errors.name && <div className="text-red-500">{errors.name.message}</div>}
                </div>
                <div className="mb-2">
                  <label htmlFor="phone">Phone number</label>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    placeholder="09XXXXXXXX"
                    className="w-full"
                    {...register('phone', {
                      required: 'Please enter your phone number',
                      validate: (v) =>
                        PHONE_RE.test(v.replace(/[\s-]/g, '')) || 'Enter a valid Ethiopian mobile number (09... or 07...)',
                    })}
                  />
                  {errors.phone && <div className="text-red-500">{errors.phone.message}</div>}
                </div>
                <div className="mb-2">
                  <label htmlFor="city">City (optional)</label>
                  <input
                    id="city"
                    type="text"
                    maxLength={40}
                    placeholder="e.g. Addis Ababa"
                    className="w-full"
                    {...register('city')}
                  />
                </div>
                <div className="mb-2">
                  <label htmlFor="address">Area / landmark (optional)</label>
                  <input
                    id="address"
                    type="text"
                    maxLength={200}
                    placeholder="You can also tell us by phone"
                    className="w-full"
                    {...register('address')}
                  />
                </div>
                <div className="mb-3">
                  <label htmlFor="note">Note (optional)</label>
                  <input id="note" type="text" maxLength={300} className="w-full" {...register('note')} />
                </div>
                <button className="primary-button w-full" disabled={sending}>
                  {sending ? 'Sending...' : 'Send order request'}
                </button>
              </form>
            )}

            <p className="mb-3 mt-6 text-center text-sm text-gray-600">Or call us to order</p>
            {callButton}
            <Link href="/search" className="btn-secondary mt-4 block w-full text-center">
              {t('cart.continue')}
            </Link>
          </div>
        </div>
      )}
    </Layout>
  );
}

export default dynamic(() => Promise.resolve(CartScreen), { ssr: false });
import dynamic from 'next/dynamic';
import axios from 'axios';
import Cookies from 'js-cookie';
import { useSession } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { getError } from '../utils/error';
import '@fortawesome/fontawesome-free/css/all.css';
import { BsPhoneVibrate } from 'react-icons/bs';

// Same limit as MAX_QTY in pages/api/orders/index.js
const MAX_QTY = 10000;

// Quantity box: type any number (up to MAX_QTY), saved when you leave the box or press Enter.
// `key` on the element makes it restart when the saved quantity changes.
function QtyInput({ value, onCommit }) {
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
      aria-label="Quantity"
      className="w-24 text-right"
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        }
      }}
    />
  );
}

const SHOP_PHONE = '0977757992';
// Same rule as the server: 09xxxxxxxx / 07xxxxxxxx, with an optional 0, 251 or +251 prefix
const PHONE_RE = /^(?:\+?251|0)?[79]\d{8}$/;

const newKey = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

function CartScreen() {
  const locale = useLocale();
  const { state, dispatch } = useContext(Store);
  const {
    cart: { cartItems },
  } = state;
  const { data: session, status: authStatus } = useSession();

  const [sending, setSending] = useState(false);
  const [placed, setPlaced] = useState(null); // set after a successful request
  const keyRef = useRef(newKey());

  const {
    handleSubmit,
    register,
    setValue,
    formState: { errors },
  } = useForm();

  // Pre-fill the name from the account
  const accountName = session?.user?.name;
  useEffect(() => {
    if (accountName) setValue('name', accountName);
  }, [accountName, setValue]);

  // A different cart gets a new idempotency key. Re-sending the SAME cart (after a lost
  // response, say) keeps its key, so the server returns the existing request instead of
  // creating a second one.
  const cartSignature = cartItems.map((i) => `${i._id}:${i.quantity}`).join('|');
  useEffect(() => {
    keyRef.current = newKey();
  }, [cartSignature]);

  const removeItemHandler = (item) => {
    dispatch({ type: 'CART_REMOVE_ITEM', payload: item });
  };

  const updateCartHandler = async (item, qty) => {
    const quantity = Number(qty);
    try {
      const { data } = await axios.get(`/api/products/${item._id}`);
      if (!data) {
        return toast.error('Could not update the cart. Please try again.');
      }
      dispatch({
        type: 'CART_ADD_ITEM',
        payload: { ...item, quantity, price: data.price, countInStock: data.countInStock },
      });
      toast.success('Product updated in the cart');
    } catch (err) {
      toast.error('Could not update the cart. Please try again.');
    }
  };

  const submitHandler = async (form) => {
    const items = cartItems.filter((i) => i._id).map((i) => ({ productId: i._id, qty: i.quantity }));
    if (items.length === 0) return toast.error('Your cart is empty.');
    if (items.length !== cartItems.length) {
      return toast.error('Some items in your cart are outdated. Please remove them and add them again.');
    }

    setSending(true);
    try {
      const { data } = await axios.post('/api/orders', {
        items,
        customer: {
          name: form.name,
          phone: form.phone,
          city: form.city,
          address: form.address,
          note: form.note,
        },
        idempotencyKey: keyRef.current,
      });
      Cookies.remove('cart');
      dispatch({ type: 'CART_RESET' });
      keyRef.current = newKey();
      setPlaced({ id: data.orderId, itemsPrice: data.itemsPrice, phone: form.phone });
    } catch (err) {
      toast.error(getError(err));
    } finally {
      setSending(false);
    }
  };

  const callButton = (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <a href={`tel:${SHOP_PHONE}`} className="primary-button">
        <span style={{ display: 'flex', alignItems: 'center' }}>
          <BsPhoneVibrate size={28} />
          <span style={{ marginLeft: '10px' }}>{SHOP_PHONE}</span>
        </span>
      </a>
    </div>
  );

  // ---- success screen ----
  if (placed) {
    return (
      <Layout title="Order request sent">
        <div className="mx-auto max-w-screen-md card p-5">
          <h1 className="mb-3 text-xl">Request received</h1>
          <p className="mb-2">
            Reference: <b>#{String(placed.id).slice(-6).toUpperCase()}</b>
          </p>
          <p className="mb-2">
            Items total: <b>ETB&nbsp;{Number(placed.itemsPrice).toLocaleString('en-US')}</b> (delivery price not
            added yet)
          </p>
          <p className="mb-4">
            We will call you on <b>{placed.phone}</b> to confirm the items (and when we can have them, if we need to get
            them), the delivery price and the payment. You decide then.
          </p>
          <div className="mb-4">{callButton}</div>
          <Link href="/">Continue shopping</Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Shopping Cart">
      <h1 className="mb-4 text-xl">Shopping Cart</h1>
      {cartItems.length === 0 ? (
        <div>
          Cart is empty. <Link href="/">Go shopping</Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-4 md:gap-5">
          <div className="overflow-x-auto md:col-span-3">
            <table className="min-w-full ">
              <thead className="border-b">
                <tr>
                  <th className="p-5 text-left">Item</th>
                  <th className="p-5 text-right">Quantity</th>
                  <th className="p-5 text-right">Price</th>
                  <th className="p-5">Action</th>
                </tr>
              </thead>
              <tbody>
                {cartItems.map((item) => (
                  <tr key={item.slug} className="border-b">
                    <td>
                      <Link href={`/product/${item.slug}`} className="flex items-center">
                        {item.image?.[0] && (
                          <Image
                            src={item.image[0]}
                            alt={productNames(item, locale).title}
                            width={50}
                            height={50}
                            style={{
                              maxWidth: '100%',
                              height: 'auto',
                            }}
                          ></Image>
                        )}
                        {productNames(item, locale).title}
                      </Link>
                    </td>
                    <td className="p-5 text-right">
                      <QtyInput key={`${item._id}-${item.quantity}`} value={item.quantity} onCommit={(q) => updateCartHandler(item, q)} />
                    </td>
                    <td className="p-5 text-right">ETB&nbsp;{item.price}</td>
                    <td className="p-5 text-center">
                      <button onClick={() => removeItemHandler(item)} aria-label="Remove item">
                        <XCircleIcon className="h-5 w-5"></XCircleIcon>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card p-5">
            <div className="pb-3 text-xl">
              Subtotal ({cartItems.reduce((a, c) => a + c.quantity, 0)}) : ETB&nbsp;&nbsp;
              {cartItems.reduce((a, c) => a + c.quantity * c.price, 0)}
            </div>
            <p className="mb-3 text-sm text-gray-600">
              Delivery is arranged separately. After you send the request we call you to confirm the items, the delivery price and the payment. Nothing is charged now.
            </p>

            {authStatus === 'loading' ? null : authStatus !== 'authenticated' ? (
              <div className="mb-4">
                <Link href="/login?redirect=/cart" className="primary-button block text-center">
                  Sign in to send your order request
                </Link>
              </div>
            ) : (
              <form onSubmit={(e) => handleSubmit(submitHandler)(e)} className="mb-4">
                <div className="mb-2">
                  <label htmlFor="name">Name</label>
                  <input
                    id="name"
                    type="text"
                    className="w-full"
                    {...register('name', {
                      required: 'Please enter your name',
                      minLength: { value: 2, message: 'Please enter your name' },
                      maxLength: { value: 80, message: 'Name is too long' },
                    })}
                  />
                  {errors.name && <div className="text-red-500">{errors.name.message}</div>}
                </div>
                <div className="mb-2">
                  <label htmlFor="phone">Phone number</label>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    placeholder="09XXXXXXXX"
                    className="w-full"
                    {...register('phone', {
                      required: 'Please enter your phone number',
                      validate: (v) =>
                        PHONE_RE.test(v.replace(/[\s-]/g, '')) || 'Enter a valid Ethiopian mobile number (09... or 07...)',
                    })}
                  />
                  {errors.phone && <div className="text-red-500">{errors.phone.message}</div>}
                </div>
                <div className="mb-2">
                  <label htmlFor="city">City (optional)</label>
                  <input
                    id="city"
                    type="text"
                    maxLength={40}
                    placeholder="e.g. Addis Ababa"
                    className="w-full"
                    {...register('city')}
                  />
                </div>
                <div className="mb-2">
                  <label htmlFor="address">Area / landmark (optional)</label>
                  <input
                    id="address"
                    type="text"
                    maxLength={200}
                    placeholder="You can also tell us by phone"
                    className="w-full"
                    {...register('address')}
                  />
                </div>
                <div className="mb-3">
                  <label htmlFor="note">Note (optional)</label>
                  <input id="note" type="text" maxLength={300} className="w-full" {...register('note')} />
                </div>
                <button className="primary-button w-full" disabled={sending}>
                  {sending ? 'Sending...' : 'Send order request'}
                </button>
              </form>
            )}

            {callButton}
          </div>
        </div>
      )}
    </Layout>
  );
}

export default dynamic(() => Promise.resolve(CartScreen), { ssr: false });