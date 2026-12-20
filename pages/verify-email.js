// Destination in: pages/verify-email.js  (new file)
import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import axios from 'axios';
import Layout from '../components/Layout';
import { getError } from '../utils/error';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const token = typeof router.query.token === 'string' ? router.query.token : '';
  const [state, setState] = useState({ status: 'idle', message: '' });

  // A button instead of confirming automatically: some mail programs open links in the
  // background to scan them, which would use up the one-time link before the customer clicks.
  const confirm = async () => {
    setState({ status: 'loading', message: '' });
    try {
      const { data } = await axios.post('/api/auth/verify', { token });
      setState({ status: 'done', message: data.message });
    } catch (err) {
      setState({ status: 'error', message: getError(err) });
    }
  };

  return (
    <Layout title="Confirm your email">
      <Head>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <div className="mx-auto max-w-screen-sm text-center">
        <h1 className="mb-4 text-xl">Confirm your email</h1>

        {state.status === 'done' ? (
          <>
            <p className="mb-4 text-green-700">{state.message}</p>
            <Link href="/login" className="primary-button inline-block">
              Log in
            </Link>
          </>
        ) : (
          <>
            {!token && router.isReady && (
              <p className="mb-4 text-red-500">This link is incomplete. Please use the link from your email.</p>
            )}
            {state.status === 'error' && <p className="mb-4 text-red-500">{state.message}</p>}
            <button
              className="primary-button"
              onClick={confirm}
              disabled={!token || state.status === 'loading'}
            >
              {state.status === 'loading' ? 'Confirming...' : 'Confirm my email'}
            </button>
            {state.status === 'error' && (
              <p className="mt-4">
                <Link href="/login" className="text-green-700 underline">
                  Go to login
                </Link>{' '}
                to request a new link.
              </p>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}