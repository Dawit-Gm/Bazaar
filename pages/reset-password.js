// Destination in: pages/reset-password.js  (new file)
import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import axios from 'axios';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import Layout from '../components/Layout';
import { getError } from '../utils/error';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const token = typeof router.query.token === 'string' ? router.query.token : '';
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const {
    handleSubmit,
    register,
    getValues,
    formState: { errors },
  } = useForm();

  const submitHandler = async ({ password }) => {
    setBusy(true);
    try {
      await axios.post('/api/auth/reset', { token, password });
      setDone(true);
    } catch (err) {
      toast.error(getError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Choose a new password">
      <Head>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <div className="mx-auto max-w-screen-md">
        <h1 className="mb-4 text-xl">Choose a new password</h1>

        {done ? (
          <>
            <p className="mb-4 text-green-700">Password changed. You can now log in.</p>
            <Link href="/login" className="primary-button inline-block">
              Log in
            </Link>
          </>
        ) : (
          <form onSubmit={handleSubmit(submitHandler)}>
            {!token && router.isReady && (
              <p className="mb-4 text-red-500">
                This link is incomplete. Please use the link from your email, or{' '}
                <Link href="/forgot-password" className="underline">
                  ask for a new one
                </Link>
                .
              </p>
            )}
            <div className="mb-4">
              <label htmlFor="password">New password</label>
              <input
                type="password"
                className="w-full"
                id="password"
                autoComplete="new-password"
                autoFocus
                {...register('password', {
                  required: 'Please enter a new password',
                  minLength: { value: 8, message: 'Password must be at least 8 characters' },
                  maxLength: { value: 72, message: 'Password must be at most 72 characters' },
                })}
              />
              {errors.password && <div className="text-red-500">{errors.password.message}</div>}
            </div>
            <div className="mb-4">
              <label htmlFor="confirmPassword">Confirm new password</label>
              <input
                type="password"
                className="w-full"
                id="confirmPassword"
                autoComplete="new-password"
                {...register('confirmPassword', {
                  required: 'Please confirm the password',
                  validate: (value) => value === getValues('password') || 'Passwords do not match',
                })}
              />
              {errors.confirmPassword && <div className="text-red-500">{errors.confirmPassword.message}</div>}
            </div>
            <div className="mb-4">
              <button className="primary-button" disabled={busy || !token}>
                {busy ? 'Saving...' : 'Change password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </Layout>
  );
}