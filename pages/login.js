// Destination in: pages/login.js  (replaces the whole file)
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { signIn, useSession } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import Layout from '../components/Layout';
import { getError } from '../utils/error';
import { toast } from 'react-toastify';
import { useRouter } from 'next/router';
import axios from 'axios';

export default function LoginScreen() {
  const { data: session } = useSession();

  const router = useRouter();
  // Only allow redirects to a path on this site ("/cart"), never "https://evil.com" or "//evil.com"
  const rawRedirect = router.query.redirect;
  const redirect =
    typeof rawRedirect === 'string' && /^\/(?![\/\\])/.test(rawRedirect) ? rawRedirect : '/';

  useEffect(() => {
    if (session?.user) {
      router.push(redirect);
    }
  }, [router, session, redirect]);

  const {
    handleSubmit,
    register,
    formState: { errors },
  } = useForm();
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const resendConfirmation = async () => {
    try {
      const { data } = await axios.post('/api/auth/resend', { email: unverifiedEmail });
      toast.success(data.message);
    } catch (err) {
      toast.error(getError(err));
    }
  };

  const submitHandler = async ({ email, password }) => {
    setUnverifiedEmail('');
    try {
      const result = await signIn('credentials', {
        redirect: false,
        email,
        password,
      });
      if (result.error === 'EmailNotVerified') {
        setUnverifiedEmail(email);
        toast.error('Please confirm your email first. We sent you a link when you registered.');
      } else if (result.error) {
        toast.error(result.error);
      }
    } catch (err) {
      toast.error(getError(err));
    }
  };
   return (
    <Layout title="Login">
      <div className="mx-auto max-w-screen-md">
        <h1 className="mb-4 text-xl">LogIn</h1>

        {/* Social Login Section */}
        <div className="mb-6 space-y-3">
          <button
            onClick={() =>
              signIn('google', { callbackUrl: redirect })
            }
            className="w-full flex items-center justify-center gap-3 bg-white border border-gray-300 text-gray-700 py-3 px-4 rounded-lg hover:bg-gray-50 transition font-medium shadow-sm"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
          </button>

          <button
            onClick={() =>
              signIn('facebook', { callbackUrl: redirect })
            }
            className="w-full flex items-center justify-center gap-3 bg-[#1877F2] text-white py-3 px-4 rounded-lg hover:bg-[#166fe5] transition font-medium shadow-sm"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
            </svg>
            Continue with Facebook
          </button>
        </div>

        {/* Divider */}
        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white text-gray-500">Or continue with email</span>
          </div>
        </div>

        {/* Email/Password Form */}
        <form onSubmit={handleSubmit(submitHandler)}>
          <div className="mb-4">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              {...register('email', {
                required: 'Please enter email',
                pattern: {
                  value: /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+.[a-zA-Z0-9-.]+$/i,
                  message: 'Please enter valid email',
                },
              })}
              className="w-full"
              id="email"
              autoFocus
            ></input>
            {errors.email && (
              <div className="text-red-500">{errors.email.message}</div>
            )}
          </div>

          <div className="mb-4">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              {...register('password', {
                required: 'Please enter password',
                              })}
              className="w-full"
              id="password"
            ></input>
            {errors.password && (
              <div className="text-red-500">{errors.password.message}</div>
            )}
          </div>

          {unverifiedEmail && (
            <div className="mb-4 rounded border border-yellow-300 bg-yellow-50 p-3 text-sm">
              Your email is not confirmed yet. Open the link we sent to <b>{unverifiedEmail}</b> (check spam too).{' '}
              <button type="button" className="text-green-700 underline" onClick={resendConfirmation}>
                Resend confirmation email
              </button>
            </div>
          )}

          <div className="mb-4">
            <button className="primary-button">LogIn</button>
          </div>

          <div className="mb-4">
            <Link href="/forgot-password" className="text-green-700 underline">
              Forgot your password?
            </Link>
          </div>

          <div className="mb-4">
            Don&apos;t have an account? &nbsp;
            <Link href={`/register?redirect=${encodeURIComponent(redirect)}`}>Register</Link>
          </div>
        </form>
      </div>
    </Layout>
  );
}