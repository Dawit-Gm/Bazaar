// Destination in: pages/admin/dashboard.js  (replaces the whole file)
import axios from 'axios';
import Link from 'next/link';
import React, { useEffect, useReducer } from 'react';
import Layout from '../../components/Layout';
import { getError } from '../../utils/error';

function reducer(state, action) {
  switch (action.type) {
    case 'FETCH_REQUEST':
      return { ...state, loading: true, error: '' };
    case 'FETCH_SUCCESS':
      return { ...state, loading: false, summary: action.payload, error: '' };
    case 'FETCH_FAIL':
      return { ...state, loading: false, error: action.payload };
    default:
      return state;
  }
}

const etb = (n) => `${Number(n || 0).toLocaleString('en-US')} ETB`;

function Card({ value, label, href, linkText, highlight }) {
  return (
    <div className={`card m-2 p-5 ${highlight ? 'border-2 border-green-600' : ''}`}>
      <p className="text-3xl">{value}</p>
      <p>{label}</p>
      {href && <Link href={href}>{linkText}</Link>}
    </div>
  );
}

function AdminDashboardScreen() {
  const [{ loading, error, summary }, dispatch] = useReducer(reducer, {
    loading: true,
    summary: {},
    error: '',
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        dispatch({ type: 'FETCH_REQUEST' });
        const { data } = await axios.get('/api/admin/summary');
        dispatch({ type: 'FETCH_SUCCESS', payload: data });
      } catch (err) {
        dispatch({ type: 'FETCH_FAIL', payload: getError(err) });
      }
    };
    fetchData();
  }, []);

  const o = summary.orders || {};

  return (
    <Layout title="Admin Dashboard">
      <div className="grid  md:grid-cols-4 md:gap-5">
        <div>
          <ul>
            <li>
              <Link href="/admin/dashboard" className="font-bold">
                Dashboard
              </Link>
            </li>
            <li>
              <Link href="/admin/products">Products</Link>
            </li>
            <li>
              <Link href="/admin/users">Users</Link>
            </li>
            <li>
              <Link href="/admin/orders">Orders</Link>
            </li>
          </ul>
        </div>
        <div className="md:col-span-3">
          <h1 className="mb-4 text-xl">Admin Dashboard</h1>
          {loading ? (
            <div>Loading...</div>
          ) : error ? (
            <div className="alert-error">{error}</div>
          ) : (
            <div>
              <h2 className="mb-2 text-lg">Orders</h2>
              <div className="grid grid-cols-2 md:grid-cols-3">
                <Card
                  value={o.pending ?? 0}
                  label="New requests (to check)"
                  href="/admin/orders"
                  linkText="Open orders"
                  highlight={(o.pending ?? 0) > 0}
                />
                <Card value={o.quoted ?? 0} label="Waiting for customer's yes" />
                <Card value={o.confirmed ?? 0} label="Confirmed, to dispatch" highlight={(o.confirmed ?? 0) > 0} />
                <Card value={o.dispatched ?? 0} label="On the way" />
                <Card value={o.delivered ?? 0} label="Delivered" />
                <Card value={etb(summary.deliveredSales)} label="Delivered sales (cash)" />
              </div>

              <h2 className="mb-2 mt-6 text-lg">Shop</h2>
              <div className="grid grid-cols-2 md:grid-cols-3">
                <Card value={summary.productsCount ?? 0} label="Products" href="/admin/products" linkText="View products" />
                <Card value={summary.usersCount ?? 0} label="Users" href="/admin/users" linkText="View users" />
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

AdminDashboardScreen.auth = { adminOnly: true };
export default AdminDashboardScreen;