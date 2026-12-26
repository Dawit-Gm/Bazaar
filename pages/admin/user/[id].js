// Destination in: pages/admin/user/[id].js  (NEW file: create the folder pages/admin/user/ first)
import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/router';
import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import Layout from '../../../components/Layout';
import { getError } from '../../../utils/error';

export default function AdminUserEditScreen() {
  const router = useRouter();
  const userId = router.query.id;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState(null);
  const [name, setName] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const { data } = await axios.get(`/api/admin/users/${userId}`);
        if (cancelled) return;
        setUser(data);
        setName(data.name || '');
        setIsAdmin(data.isAdmin === true);
        setError('');
      } catch (err) {
        if (!cancelled) setError(getError(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const apply = (data) => {
    setUser(data.user);
    setName(data.user.name || '');
    setIsAdmin(data.user.isAdmin === true);
  };

  const submitHandler = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const { data } = await axios.put(`/api/admin/users/${userId}`, { name, isAdmin });
      apply(data);
      toast.success('User updated successfully');
      router.push('/admin/users');
    } catch (err) {
      toast.error(getError(err));
    } finally {
      setSaving(false);
    }
  };

  const confirmEmail = async () => {
    if (!window.confirm('Mark this email address as confirmed?')) return;
    try {
      setSaving(true);
      const { data } = await axios.put(`/api/admin/users/${userId}`, { confirmEmail: true });
      apply(data);
      toast.success('Email marked as confirmed');
    } catch (err) {
      toast.error(getError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title="Edit user">
      <div className="grid md:grid-cols-4 md:gap-5">
        <div>
          <ul>
            <li>
              <Link href="/admin/dashboard">Dashboard</Link>
            </li>
            <li>
              <Link href="/admin/products">Products</Link>
            </li>
            <li>
              <Link href="/admin/users" className="font-bold">
                Users
              </Link>
            </li>
            <li>
              <Link href="/admin/orders">Orders</Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3">
          <h1 className="mb-4 text-xl">Edit user</h1>

          {loading ? (
            <div>Loading...</div>
          ) : error ? (
            <div className="alert-error">{error}</div>
          ) : (
            <form className="mx-auto max-w-screen-md" onSubmit={submitHandler}>
              <div className="mb-4">
                <label htmlFor="email">Email</label>
                <input id="email" className="w-full" value={user.email} disabled readOnly />
                <p className="mt-1 text-sm text-stone">
                  Email cannot be changed here.{' '}
                  {user.emailVerified === 'pending' ? 'Not confirmed yet.' : 'Confirmed.'}
                </p>
                {user.emailVerified === 'pending' && (
                  <button type="button" className="default-button mt-2" onClick={confirmEmail} disabled={saving}>
                    Mark email as confirmed
                  </button>
                )}
              </div>

              <div className="mb-4">
                <label htmlFor="name">Name</label>
                <input
                  id="name"
                  className="w-full"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  maxLength={80}
                  required
                />
              </div>

              <div className="mb-4">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={isAdmin}
                    onChange={(e) => setIsAdmin(e.target.checked)}
                    disabled={user.isSelf}
                  />
                  <span>Administrator (can manage products, orders and users)</span>
                </label>
                {user.isSelf && (
                  <p className="mt-1 text-sm text-stone">
                    This is your own account, so admin rights cannot be removed here.
                  </p>
                )}
              </div>

              <div className="mb-4">
                <button className="primary-button" disabled={saving}>
                  {saving ? 'Saving...' : 'Update'}
                </button>
              </div>
              <div className="mb-4">
                <Link href="/admin/users">Back</Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </Layout>
  );
}

AdminUserEditScreen.auth = { adminOnly: true };