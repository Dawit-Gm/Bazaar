// Destination in: pages/register.js  (replaces the whole file)
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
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
    getValues,
    formState: { errors },
  } = useForm();
  // After signing up the customer must confirm the email, so we do NOT log in here
  const [sent, setSent] = useState(null); // { email, emailSent }
  const submitHandler = async ({ name, email, password }) => {
    try {
      const { data } = await axios.post('/api/auth/signup', {
        name,
        email,
        password,
      });
      setSent({ email, emailSent: data.emailSent !== false });
    } catch (err) {
      toast.error(getError(err));
    }
  };

  const resend = async () => {
    try {
      const { data } = await axios.post('/api/auth/resend', { email: sent.email });
      toast.success(data.message);
    } catch (err) {
      toast.error(getError(err));
    }
  };

  if (sent) {
    return (
      <Layout title="Check your email">
        <div className="mx-auto max-w-screen-md text-center">
          <h1 className="mb-4 text-xl">Check your email</h1>
          <p className="mb-4">
            {sent.emailSent ? (
              <>
                We sent a confirmation link to <b>{sent.email}</b>. Open it to activate your account, then log in.
                Please check your spam folder too.
              </>
            ) : (
              <>Your account was created, but we could not send the email to <b>{sent.email}</b>. Please try again below.</>
            )}
          </p>
          <button type="button" className="text-green-700 underline" onClick={resend}>
            Send the email again
          </button>
          <div className="mt-6">
            <Link href={`/login?redirect=${encodeURIComponent(redirect)}`} className="primary-button inline-block">
              Go to login
            </Link>
          </div>
        </div>
      </Layout>
    );
  }
  return (
    <Layout title="Create Account">
      <form
        className="mx-auto max-w-screen-md"
        onSubmit={handleSubmit(submitHandler)}
      >
        <h1 className="mb-4 text-xl">Create Account</h1>
        <div className="mb-4">
          <label htmlFor="name">Name</label>
          <input
            type="text"
            className="w-full"
            id="name"
            autoFocus
            {...register('name', {
              required: 'Please enter name',
            })}
          />
          {errors.name && (
            <div className="text-red-500">{errors.name.message}</div>
          )}
        </div>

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
              minLength: { value: 8, message: 'Password must be at least 8 characters' },
            })}
            className="w-full"
            id="password"
            autoFocus
          ></input>
          {errors.password && (
            <div className="text-red-500 ">{errors.password.message}</div>
          )}
        </div>
        <div className="mb-4">
          <label htmlFor="confirmPassword">Confirm Password</label>
          <input
            className="w-full"
            type="password"
            id="confirmPassword"
            {...register('confirmPassword', {
              required: 'Please enter confirm password',
              validate: (value) => value === getValues('password'),
              minLength: {
                value: 8,
                message: 'Confirm password must be at least 8 characters',
              },
            })}
          />
          {errors.confirmPassword && (
            <div className="text-red-500 ">
              {errors.confirmPassword.message}
            </div>
          )}
          {errors.confirmPassword &&
            errors.confirmPassword.type === 'validate' && (
              <div className="text-red-500 ">Password do not match</div>
            )}
        </div>

        <div className="mb-4 ">
          <button className="primary-button">Register</button>
        </div>
        <div className="mb-4 ">
           Already have an account? &nbsp;
          <Link href={`/login?redirect=${encodeURIComponent(redirect)}`}>LogIn</Link>
        </div>
      </form>
    </Layout>
  );
}