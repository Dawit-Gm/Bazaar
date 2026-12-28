// Destination in: pages/orders.js  (replaces the whole file)
import axios from 'axios';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import Layout from '../components/Layout';
import { getError } from '../utils/error';
import { BsPhoneVibrate } from 'react-icons/bs';

const SHOP_PHONE = '0977757992';

const LABELS = {
  pending: 'Checking your items',
  quoted: 'Delivery price ready',
  confirmed: 'Confirmed',
  dispatched: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
const HELP = {
  pending: 'We are checking your items and will call you with the delivery price.',
  quoted: 'Please accept or decline the delivery price below. You pay cash only when you receive the goods.',
  confirmed: 'Thank you. We are arranging delivery.',
  dispatched: 'Your goods are on the way. Pay cash when you receive them.',
  delivered: 'Delivered. Thank you for shopping with Bazaar!',
  cancelled: 'This request was cancelled.',
};
const HELP_ADVANCE = {
  pending: 'This order has a bulk item. We are checking availability and will call you with the delivery price and the advance payment.',
  quoted: 'Please read the prices below. If you accept, we will tell you how to pay the advance. The goods are delivered after the advance payment is received.',
  confirmed: 'Thank you. Please pay the advance as we explained by phone. We deliver after we receive it.',
  dispatched: 'Your goods are on the way with our delivery partner.',
  delivered: 'Delivered. Thank you for shopping with Bazaar!',
  cancelled: 'This request was cancelled.',
};
const BADGE = {
  pending: 'bg-yellow-100 text-yellow-800',
  quoted: 'bg-blue-100 text-blue-800',
  confirmed: 'bg-green-100 text-green-800',
  dispatched: 'bg-purple-100 text-purple-800',
  delivered: 'bg-gray-200 text-gray-800',
  cancelled: 'bg-red-100 text-red-800',
};

const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const when = (d) => new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export default function MyOrdersScreen() {
  const { status: authStatus } = useSession();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await axios.get('/api/orders/mine');
        if (!cancelled) setOrders(data);
      } catch (err) {
        if (!cancelled) setError(getError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authStatus]);

  const act = async (order, action) => {
    const question =
      action === 'accept'
        ? order.paymentMethod === 'ADVANCE'
          ? `Accept the price? Total ETB ${fmt(order.totalPrice)}. You pay an advance of ETB ${fmt(order.depositAmount)} before delivery${
              order.totalPrice > order.depositAmount ? ` and the rest, ETB ${fmt(order.totalPrice - order.depositAmount)}, on delivery` : ''
            }.`
          : `Accept the delivery price? You will pay ETB ${fmt(order.totalPrice)} in cash when you receive the goods.`
        : 'Cancel this order request?';
    if (!window.confirm(question)) return;

    setBusyId(order._id);
    try {
      const { data } = await axios.put(`/api/orders/${order._id}`, { action });
      setOrders((list) => list.map((o) => (o._id === data._id ? data : o)));
      toast.success(action === 'accept' ? 'Thank you! We will arrange delivery.' : 'Request cancelled');
    } catch (err) {
      toast.error(getError(err));
    } finally {
      setBusyId(null);
    }
  };

  if (authStatus === 'loading') {
    return (
      <Layout title="My Orders">
        <div>Loading...</div>
      </Layout>
    );
  }
  if (authStatus !== 'authenticated') {
    return (
      <Layout title="My Orders">
        <div>
          Please <Link href="/login?redirect=/orders">sign in</Link> to see your orders.
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="My Orders">
      <h1 className="mb-4 text-xl">My Orders</h1>
      {loading ? (
        <div>Loading...</div>
      ) : error ? (
        <div className="alert-error">{error}</div>
      ) : orders.length === 0 ? (
        <div>
          You have no order requests yet. <Link href="/search">Browse products</Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {orders.map((o) => {
            const busy = busyId === o._id;
            const advance = o.paymentMethod === 'ADVANCE';
            const dep = Number(o.depositAmount) || 0;
            return (
              <div key={o._id} className="card p-5">
                <div className="mb-2 flex items-center justify-between">
                  <b>#{o._id.slice(-6).toUpperCase()}</b>
                  <span className={`rounded px-2 py-1 text-sm ${BADGE[o.status]}`}>{LABELS[o.status]}</span>
                </div>
                <div className="mb-2 text-sm text-gray-600">{when(o.createdAt)}</div>

                <ul className="mb-2">
                  {o.items.map((it) => (
                    <li key={`${it.product}-${it.slug}`}>
                      {it.quantity} x <Link href={`/product/${it.slug}`}>{it.name}</Link> (ETB {fmt(it.price)})
                      {(it.reserved ?? it.quantity) < it.quantity && (
                        <span className="text-sm text-stone"> (we will get it for you)</span>
                      )}
                    </li>
                  ))}
                </ul>

                <div>Items: ETB {fmt(o.itemsPrice)}</div>
                <div>
                  Delivery:{' '}
                  {o.shippingPrice == null ? 'we will tell you after we check' : `ETB ${fmt(o.shippingPrice)}`}
                  {o.deliveryProvider ? ` (${o.deliveryProvider})` : ''}
                </div>
                {o.shippingPrice != null && o.status !== 'cancelled' && !advance && (
                  <div className="font-bold">Cash to pay on delivery: ETB {fmt(o.totalPrice)}</div>
                )}
                {advance && o.shippingPrice != null && o.status !== 'cancelled' && (
                  <div className="mt-1">
                    <div className="font-bold">Total: ETB {fmt(o.totalPrice)}</div>
                    {dep > 0 && (
                      <div>
                        Advance payment: <b>ETB {fmt(dep)}</b>{' '}
                        {o.depositPaidAt ? '(received, thank you)' : '(please pay before delivery)'}
                      </div>
                    )}
                    {dep > 0 && o.totalPrice - dep > 0 && (
                      <div>Rest, cash on delivery: ETB {fmt(o.totalPrice - dep)}</div>
                    )}
                  </div>
                )}
                {o.shopMessage && o.status !== 'cancelled' && (
                  <div className="mt-2 rounded bg-sand p-2 text-sm">
                    <b>Message from Bazaar:</b> {o.shopMessage}
                  </div>
                )}

                <p className="my-3 text-sm text-gray-600">{(advance ? HELP_ADVANCE : HELP)[o.status]}</p>

                <div className="flex flex-wrap gap-2">
                  {o.status === 'quoted' && !o.depositPaidAt && (
                    <>
                      <button className="primary-button" disabled={busy} onClick={() => act(o, 'accept')}>
                        Accept price
                      </button>
                      <button className="default-button" disabled={busy} onClick={() => act(o, 'cancel')}>
                        Decline
                      </button>
                    </>
                  )}
                  {o.status === 'pending' && (
                    <button className="default-button" disabled={busy} onClick={() => act(o, 'cancel')}>
                      Cancel request
                    </button>
                  )}
                  {(['confirmed', 'dispatched'].includes(o.status) || (o.status === 'quoted' && o.depositPaidAt)) && (
                    <a href={`tel:${SHOP_PHONE}`} className="default-button">
                      <span style={{ display: 'inline-flex', alignItems: 'center' }}>
                        <BsPhoneVibrate size={18} />
                        <span style={{ marginLeft: '8px' }}>Call us</span>
                      </span>
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Layout>
  );
}