// Destination in: utils/email.js  (new file)
//
// Sends transactional email through the Resend HTTP API (no extra npm package needed).
// Env: EMAIL_API_KEY (secret) and EMAIL_FROM, e.g.  Bazaar <no-reply@bazaar.et>
// To use Brevo / SendGrid / Postmark instead, only the fetch() call in sendEmail() changes.
//
// sendEmail NEVER throws: it returns true/false, so an email problem can't break signup.
// In development, with no API key set, the email text (including the link) is printed to
// the terminal so you can test the whole flow without sending real mail.
import { SITE_URL } from './site';

const TIMEOUT_MS = 8000;

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export async function sendEmail({ to, subject, html, text }) {
  const key = process.env.EMAIL_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!key || !from) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`\n[email:dev] To: ${to}\nSubject: ${subject}\n${text}\n`);
    } else {
      console.warn('[email] EMAIL_API_KEY / EMAIL_FROM not set: email not sent');
    }
    return false;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      console.error('[email] provider refused the message, status', res.status);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[email] send failed:', err?.name || 'error');
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function layout(title, intro, buttonLabel, url, outro) {
  const html = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;background:#f6f6f6;margin:0;padding:24px">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:8px;padding:24px">
<h2 style="margin:0 0 12px;color:#166534">${esc(title)}</h2>
<p style="line-height:1.5;color:#222">${intro}</p>
<p style="margin:24px 0"><a href="${esc(url)}" style="background:#16a34a;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;display:inline-block">${esc(buttonLabel)}</a></p>
<p style="line-height:1.5;color:#555;font-size:13px">If the button does not work, copy this link into your browser:<br>${esc(url)}</p>
<p style="line-height:1.5;color:#555;font-size:13px">${outro}</p>
<p style="color:#999;font-size:12px;margin-top:24px">Bazaar.et</p>
</div></body></html>`;
  return html;
}

export function verifyEmailMessage(name, token) {
  const url = `${SITE_URL}/verify-email?token=${token}`;
  return {
    subject: 'Confirm your email for Bazaar',
    html: layout(
      'Confirm your email',
      `Hello ${esc(name)}, thank you for creating a Bazaar account. Please confirm your email address to start shopping.`,
      'Confirm my email',
      url,
      'This link works for 24 hours. If you did not create this account you can ignore this email.'
    ),
    text: `Hello ${name},\n\nConfirm your email for Bazaar (link works for 24 hours):\n${url}\n\nIf you did not create this account, ignore this email.`,
  };
}

export function resetEmailMessage(name, token) {
  const url = `${SITE_URL}/reset-password?token=${token}`;
  return {
    subject: 'Reset your Bazaar password',
    html: layout(
      'Reset your password',
      `Hello ${esc(name)}, we received a request to reset the password of your Bazaar account.`,
      'Choose a new password',
      url,
      'This link works for 1 hour and can be used once. If you did not ask for this, you can ignore this email: your password stays the same.'
    ),
    text: `Hello ${name},\n\nReset your Bazaar password (link works for 1 hour):\n${url}\n\nIf you did not ask for this, ignore this email.`,
  };
}