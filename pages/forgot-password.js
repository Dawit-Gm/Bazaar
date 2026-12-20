// Destination in: pages/forgot-password.js  (new file)
import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import axios from 'axios';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import Layout from '../components/Layout';
import { getError } from '../utils/error';

export default function ForgotPasswordScreen() {
  const [sentMessage, setSentMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const {
    handleSubmit,
    register,
    formState: { errors },
  } = useForm();

  const submitHandler = async ({ email }) => {
    setBusy(true);
    try {
      const { data } = await axios.post('/api/auth/forgot', { email });
      setSentMessage(data.message);
    } catch (err) {
      toast.error(getError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout title="Forgot password">
      <Head>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <div className="mx-auto max-w-screen-md">
        <h1 className="mb-4 text-xl">Forgot your password?</h1>

        {sentMessage ? (
          <>
            <p className="mb-4 text-green-700">{sentMessage}</p>
            <Link href="/login" className="text-green-700 underline">
              Back to login
            </Link>
          </>
        ) : (
          <form onSubmit={handleSubmit(submitHandler)}>
            <p className="mb-4 text-gray-600">
              Enter the email of your account and we will send you a link to choose a new password.
            </p>
            <div className="mb-4">
              <label htmlFor="email">Email</label>
              <input
                type="email"
                className="w-full"
                id="email"
                autoFocus
                {...register('email', {
                  required: 'Please enter email',
                  pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Please enter valid email' },
                })}
              />
              {errors.email && <div className="text-red-500">{errors.email.message}</div>}
            </div>
            <div className="mb-4">
              <button className="primary-button" disabled={busy}>
                {busy ? 'Sending...' : 'Send reset link'}
              </button>
            </div>
            <Link href="/login" className="text-green-700 underline">
              Back to login
            </Link>
          </form>
        )}
      </div>
    </Layout>
  );
}