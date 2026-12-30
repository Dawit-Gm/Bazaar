// Destination in : pages/admin/orders.js  (replaces the whole file)
import axios from 'axios';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import { getError } from '../../utils/error';

const STATUSES = ['pending', 'quoted', 'confirmed', 'dispatched', 'delivered', 'cancelled'];
const LABELS = {
  pending: 'New',
  quoted: 'Quoted',
  confirmed: 'Confirmed',
  dispatched: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
const HELP = {
  pending: 'New request. Check the items, find a delivery provider, then send the delivery price.',
  quoted: 'Price sent. Waiting for the customer to say yes or no.',
  confirmed: 'Customer said yes. Arrange pickup and delivery.',
  dispatched: 'Goods are with the delivery provider.',
  delivered: 'Done.',
  cancelled: 'Cancelled. Reserved stock was returned.',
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

function AdminSidebar() {
  return (
    <ul>
      <li>
        <Link href="/admin/dashboard">Dashboard</Link>
      </li>
      <li>
        <Link href="/admin/orders" className="font-bold">
          Orders
        </Link>
      </li>
      <li>
        <Link href="/admin/products">Products</Link>
      </li>
      <li>
        <Link href="/admin/users">Users</Link>
      </li>
    </ul>
  );
}

function OrderDetails({ order, onUpdate, onDelete }) {
  const [fee, setFee] = useState(order.shippingPrice ?? '');
  const [provider, setProvider] = useState(order.deliveryProvider || '');
  const [note, setNote] = useState(order.adminNote || '');
  const [deposit, setDeposit] = useState(order.depositAmount ?? '');
  const [shopMsg, setShopMsg] = useState(order.shopMessage || '');
  const [busy, setBusy] = useState(false);

  const act = async (status, extra = {}) => {
    if (status === 'cancelled') {
      const refund = order.depositPaidAt ? ' The customer already paid an advance: REFUND it yourself.' : '';
      if (!window.confirm(`Cancel this order? The reserved stock will be returned.${refund}`)) return;
    }
    setBusy(true);
    try {
      const { data } = await axios.put(`/api/admin/orders/${order._id}`, {
        status,
        deliveryProvider: provider,
        adminNote: note,
        shopMessage: shopMsg,
        ...extra,
      });
      onUpdate(data);
      toast.success(`Order is now "${LABELS[status]}"`);
    } catch (err) {
      toast.error(getError(err));
    } finally {
      setBusy(false);
    }
  };

  const total = Number(order.itemsPrice || 0) + Number(fee || 0);

  const sendQuote = () => {
    if (fee === '' || Number.isNaN(Number(fee)) || Number(fee) < 0) {
      return toast.error('Enter the delivery price in ETB (0 for free delivery).');
    }
    if (deposit !== '' && (Number(deposit) <= 0 || Number(deposit) > total)) {
      return toast.error('The advance payment must be more than 0 and not more than the total (or leave it empty).');
    }
    act('quoted', { shippingPrice: Number(fee), depositAmount: deposit === '' ? '' : Number(deposit) });
  };

  // Deposit received / undo (does not change the status)
  const deleteOrder = async () => {
    const msg =
      order.status === 'delivered'
        ? 'Delete this DELIVERED order for good? It will also disappear from your sales totals.'
        : 'Delete this cancelled order for good?';
    if (!window.confirm(`${msg} This cannot be undone.`)) return;
    setBusy(true);
    try {
      await axios.delete(`/api/admin/orders/${order._id}`);
      toast.success('Order deleted');
      onDelete();
    } catch (err) {
      toast.error(getError(err));
      setBusy(false);
    }
  };

  const depositAction = async (action) => {
    setBusy(true);
    try {
      const { data } = await axios.put(`/api/admin/orders/${order._id}`, { action });
      onUpdate(data);
      toast.success(action === 'depositPaid' ? 'Advance marked as received' : 'Advance mark removed');
    } catch (err) {
      toast.error(getError(err));
    } finally {
      setBusy(false);
    }
  };

  const canQuote = order.status === 'pending' || order.status === 'quoted';
  const c = order.customer || {};

  return (
    <div className="grid gap-4 p-4 md:grid-cols-2 bg-gray-50">
      <div>
        <h3 className="font-bold mb-1">Customer</h3>
        <div>{c.name}</div>
        <div>
          <a href={`tel:${c.phone}`}>{c.phone}</a>
        </div>
        {order.user?.email && <div className="text-sm text-gray-600">Account: {order.user.email}</div>}
        {c.city && <div>City: {c.city}</div>}
        {c.address && <div>Address: {c.address}</div>}
        {c.note && <div>Note: {c.note}</div>}
        {!c.city && !c.address && (
          <div className="text-sm text-gray-600">No location given yet. Ask the customer by phone.</div>
        )}

        <h3 className="font-bold mt-4 mb-1">Items</h3>
        <ul>
          {order.items.map((it) => (
            <li key={`${it.product}-${it.slug}`}>
              {it.quantity} x{' '}
              <Link href={`/product/${it.slug}`}>{it.name}</Link> @ ETB {fmt(it.price)}
              {(it.reserved ?? it.quantity) < it.quantity && (
                <span className="ml-1 rounded bg-red-100 px-1 text-xs text-red-800">
                  {it.quantity - (it.reserved ?? 0)} NOT IN STOCK: get it
                </span>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-2">
          Items total: <b>ETB {fmt(order.itemsPrice)}</b>
        </div>
        <div>
          Delivery: <b>{order.shippingPrice == null ? 'not quoted yet' : `ETB ${fmt(order.shippingPrice)}`}</b>
          {order.deliveryProvider ? ` (${order.deliveryProvider})` : ''}
        </div>
        {order.shippingPrice != null && (
          <div>
            Total: <b>ETB {fmt(order.totalPrice)}</b>
          </div>
        )}
        {order.shippingPrice != null && Number(order.depositAmount) > 0 && (
          <div className="mt-2 rounded bg-yellow-50 p-2 text-sm">
            Advance ETB {fmt(order.depositAmount)}{' '}
            <b>{order.depositPaidAt ? `RECEIVED ${when(order.depositPaidAt)}` : 'NOT received yet'}</b> · Rest ETB{' '}
            {fmt(order.totalPrice - order.depositAmount)}
          </div>
        )}
      </div>

      <div>
        <p className="text-sm text-gray-600 mb-2">{HELP[order.status]}</p>

        {canQuote && (
          <div className="mb-3">
            <label className="block text-sm">Delivery price (ETB)</label>
            <input
              className="w-full"
              type="number"
              min="0"
              step="1"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              disabled={busy}
            />
            <label className="block text-sm mt-2">
              Advance payment you ask for (ETB, optional). Total with delivery: {fmt(total)}.
            </label>
            <input
              className="w-full"
              type="number"
              min="1"
              step="1"
              value={deposit}
              onChange={(e) => setDeposit(e.target.value)}
              disabled={busy}
            />
            <label className="block text-sm mt-2">Delivery provider</label>
            <input
              className="w-full"
              type="text"
              maxLength={80}
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              disabled={busy}
            />
          </div>
        )}

        {STATUSES.indexOf(order.status) < 4 && (
          <div className="mb-3">
            <label className="block text-sm">Message to the customer (they can read it: availability date, how to pay)</label>
            <textarea
              className="w-full"
              rows={2}
              maxLength={300}
              value={shopMsg}
              onChange={(e) => setShopMsg(e.target.value)}
              disabled={busy}
            />
            <label className="block text-sm">Private note (only you see it)</label>
            <textarea
              className="w-full"
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={busy}
            />
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {canQuote && (
            <button className="primary-button" disabled={busy} onClick={sendQuote}>
              {order.status === 'quoted' ? 'Update price' : 'Save delivery price'}
            </button>
          )}
          {order.status === 'quoted' && (
            <button className="primary-button" disabled={busy} onClick={() => act('confirmed')}>
              Customer said yes
            </button>
          )}
          {['quoted', 'confirmed'].includes(order.status) && Number(order.depositAmount) > 0 && (
            order.depositPaidAt ? (
              <button className="default-button" disabled={busy} onClick={() => depositAction('depositUnpaid')}>
                Undo advance received
              </button>
            ) : (
              <button className="primary-button" disabled={busy} onClick={() => depositAction('depositPaid')}>
                Advance received
              </button>
            )
          )}
          {order.status === 'confirmed' && (
            <button
              className="primary-button"
              disabled={busy || (Number(order.depositAmount) > 0 && !order.depositPaidAt)}
              title={Number(order.depositAmount) > 0 && !order.depositPaidAt ? 'Mark the advance payment as received first' : ''}
              onClick={() => act('dispatched')}
            >
              Mark on the way
            </button>
          )}
          {order.status === 'dispatched' && (
            <button className="primary-button" disabled={busy} onClick={() => act('delivered')}>
              Mark delivered
            </button>
          )}
          {['cancelled', 'delivered'].includes(order.status) && (
            <button className="default-button" disabled={busy} onClick={deleteOrder}>
              Delete order
            </button>
          )}
          {['pending', 'quoted', 'confirmed', 'dispatched'].includes(order.status) && (
            <button className="default-button" disabled={busy} onClick={() => act('cancelled')}>
              {order.status === 'dispatched' ? 'Customer refused' : 'Cancel order'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminOrdersScreen() {
  const { data: session, status: authStatus } = useSession();
  const isAdmin = authStatus === 'authenticated' && Boolean(session?.user?.isAdmin);

  const [filter, setFilter] = useState('pending');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const [tick, setTick] = useState(0); // bump to reload the list

  // `result` holds the last answer together with the filter/page it was fetched for.
  // "loading" is simply: the answer on screen is not for the current filter/page yet.
  const [result, setResult] = useState({
    key: '',
    data: { orders: [], pages: 1, total: 0, counts: {} },
    error: '',
  });
  const requestKey = `${filter}|${page}|${tick}`;
  const loading = result.key !== requestKey;
  const { data, error } = result;

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    axios
      .get('/api/admin/orders', { params: { status: filter === 'all' ? undefined : filter, page } })
      .then(({ data: d }) => {
        if (!cancelled) setResult({ key: requestKey, data: d, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setResult((r) => ({ ...r, key: requestKey, error: getError(err) }));
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin, filter, page, requestKey]);

  const handleUpdate = (updated) => {
    setResult((r) => ({
      ...r,
      data: {
        ...r.data,
        orders: r.data.orders.map((o) => (o._id === updated._id ? { ...o, ...updated, user: o.user } : o)),
      },
    }));
    setTick((t) => t + 1); // refresh tab counts and drop the order from this tab if its status changed
  };

  const handleDelete = () => {
    setOpenId(null);
    setTick((t) => t + 1); // reload the list and the tab counts
  };

  const pickFilter = (f) => {
    setFilter(f);
    setPage(1);
    setOpenId(null);
  };

  const allCount = Object.values(data.counts || {}).reduce((a, b) => a + b, 0);

  if (authStatus === 'loading') {
    return (
      <Layout title="Admin Orders">
        <div>Loading...</div>
      </Layout>
    );
  }
  if (!isAdmin) {
    return (
      <Layout title="Admin Orders">
        <div className="alert-error">
          Admin access only. <Link href="/login?redirect=/admin/orders">Sign in</Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Admin Orders">
      <div className="grid md:grid-cols-4 md:gap-5">
        <div>
          <AdminSidebar />
        </div>

        <div className="overflow-x-auto md:col-span-3">
          <h1 className="mb-4 text-xl">Orders</h1>

          <div className="mb-4 flex flex-wrap gap-2">
            <button
              className={filter === 'all' ? 'primary-button' : 'default-button'}
              onClick={() => pickFilter('all')}
            >
              All ({allCount})
            </button>
            {STATUSES.map((s) => (
              <button
                key={s}
                className={filter === s ? 'primary-button' : 'default-button'}
                onClick={() => pickFilter(s)}
              >
                {LABELS[s]} ({data.counts?.[s] ?? 0})
              </button>
            ))}
          </div>

          {loading ? (
            <div>Loading...</div>
          ) : error ? (
            <div className="alert-error">{error}</div>
          ) : data.orders.length === 0 ? (
            <div>No orders here.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="border-b">
                  <tr>
                    <th className="p-3 text-left">REF</th>
                    <th className="p-3 text-left">DATE</th>
                    <th className="p-3 text-left">CUSTOMER</th>
                    <th className="p-3 text-left">ITEMS</th>
                    <th className="p-3 text-left">TOTAL (ETB)</th>
                    <th className="p-3 text-left">STATUS</th>
                    <th className="p-3 text-left"></th>
                  </tr>
                </thead>
                <tbody>
                  {data.orders.map((o) => {
                    const open = openId === o._id;
                    return (
                      <React.Fragment key={o._id}>
                        <tr className="border-b">
                          <td className="p-3">#{o._id.slice(-6).toUpperCase()}</td>
                          <td className="p-3">{when(o.createdAt)}</td>
                          <td className="p-3">
                            {o.customer?.name}
                            <br />
                            <a href={`tel:${o.customer?.phone}`}>{o.customer?.phone}</a>
                          </td>
                          <td className="p-3">{o.items.reduce((a, i) => a + i.quantity, 0)}</td>
                          <td className="p-3">
                            {fmt(o.totalPrice)}
                            {o.shippingPrice == null && (
                              <span className="text-xs text-gray-600"> + delivery</span>
                            )}
                          </td>
                          <td className="p-3">
                            <span className={`rounded px-2 py-1 text-sm ${BADGE[o.status]}`}>
                              {LABELS[o.status]}
                            </span>
                          </td>
                          <td className="p-3">
                            <button className="default-button" onClick={() => setOpenId(open ? null : o._id)}>
                              {open ? 'Close' : 'Open'}
                            </button>
                          </td>
                        </tr>
                        {open && (
                          <tr className="border-b">
                            <td colSpan={7}>
                              <OrderDetails order={o} onUpdate={handleUpdate} onDelete={handleDelete} />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>

              {data.pages > 1 && (
                <div className="mt-4 flex items-center justify-center gap-4">
                  <button
                    className="default-button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  >
                    Previous
                  </button>
                  <span>
                    Page {data.page} of {data.pages}
                  </span>
                  <button
                    className="default-button"
                    disabled={page >= data.pages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

AdminOrdersScreen.auth = { adminOnly: true };