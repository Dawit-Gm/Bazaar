// Destination in: pages/profile.js  (replaces the whole file)
import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import axios from 'axios';
import Layout from '../components/Layout';
import { getError } from '../utils/error';

export default function ProfileScreen() {
  const { data: session, update } = useSession();
  const [saving, setSaving] = useState(false);

  const {
    handleSubmit,
    register,
    getValues,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm();

  // Google / Facebook accounts have no password here, so only the name can change
  const isSocial = Boolean(session?.user?.provider);
  const newPassword = watch('password');
  const email = watch('email');
  const emailChanged =
    Boolean(session?.user?.email) &&
    String(email || '').trim().toLowerCase() !== String(session.user.email).toLowerCase();
  const needsCurrentPassword = !isSocial && (Boolean(newPassword) || emailChanged);

  useEffect(() => {
    if (session?.user) {
      setValue('name', session.user.name || '');
      setValue('email', session.user.email || '');
    }
  }, [session, setValue]);

  const submitHandler = async ({ name, email, currentPassword, password }) => {
    setSaving(true);
    try {
      const { data } = await axios.put('/api/auth/update', {
        name,
        email,
        currentPassword: currentPassword || undefined,
        password: password || undefined, // empty = keep the old password
      });
      // Refresh the signed-in session from the database (no need to sign in again)
      await update();
      reset({ name, email, currentPassword: '', password: '', confirmPassword: '' });
      if (data.emailChanged) {
        toast.success(
          data.verificationSent
            ? 'Profile updated. We sent a confirmation link to your new email: confirm it before you log in again.'
            : 'Profile updated, but we could not send the confirmation email to your new address.',
          { autoClose: 10000 }
        );
      } else {
        toast.success('Profile updated successfully');
      }
    } catch (err) {
      toast.error(getError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Layout title="Profile">
      <form
        className="mx-auto max-w-screen-md"
        onSubmit={handleSubmit(submitHandler)}
      >
        <h1 className="mb-4 text-xl">Update Profile</h1>

        <div className="mb-4">
          <label htmlFor="name">Name</label>
          <input
            type="text"
            className="w-full"
            id="name"
            autoFocus
            {...register('name', {
              required: 'Please enter name',
              maxLength: { value: 80, message: 'Name is too long' },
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
            className="w-full"
            id="email"
            readOnly={isSocial}
            {...register('email', {
              required: 'Please enter email',
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: 'Please enter valid email',
              },
            })}
          />
          {isSocial && (
            <div className="text-sm text-gray-500">
              Your email comes from your {session.user.provider === 'google' ? 'Google' : 'Facebook'} account.
            </div>
          )}
          {errors.email && (
            <div className="text-red-500">{errors.email.message}</div>
          )}
        </div>

        {!isSocial && (
          <>
            <div className="mb-4">
              <label htmlFor="password">New Password (leave empty to keep your current one)</label>
              <input
                className="w-full"
                type="password"
                id="password"
                autoComplete="new-password"
                {...register('password', {
                  minLength: { value: 8, message: 'Password must be at least 8 characters' },
                  maxLength: { value: 72, message: 'Password must be at most 72 characters' },
                })}
              />
              {errors.password && (
                <div className="text-red-500 ">{errors.password.message}</div>
              )}
            </div>

            <div className="mb-4">
              <label htmlFor="confirmPassword">Confirm New Password</label>
              <input
                className="w-full"
                type="password"
                id="confirmPassword"
                autoComplete="new-password"
                {...register('confirmPassword', {
                  validate: (value) =>
                    value === (getValues('password') || '') || 'Passwords do not match',
                })}
              />
              {errors.confirmPassword && (
                <div className="text-red-500 ">{errors.confirmPassword.message}</div>
              )}
            </div>

            {needsCurrentPassword && (
              <div className="mb-4">
                <label htmlFor="currentPassword">
                  Current Password (needed to change your email or password)
                </label>
                <input
                  className="w-full"
                  type="password"
                  id="currentPassword"
                  autoComplete="current-password"
                  {...register('currentPassword', {
                    required: 'Please enter your current password',
                  })}
                />
                {errors.currentPassword && (
                  <div className="text-red-500 ">{errors.currentPassword.message}</div>
                )}
              </div>
            )}
          </>
        )}

        <div className="mb-4">
          <button className="primary-button" disabled={saving}>
            {saving ? 'Saving...' : 'Update Profile'}
          </button>
        </div>
      </form>
    </Layout>
  );
}

ProfileScreen.auth = true;