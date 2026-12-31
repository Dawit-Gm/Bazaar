// Destination in: components/TawkTo.js  (replaces the whole file)
//
// Mounted ONCE, in pages/_app.js (it must NOT also be in Layout.js).
// It hides itself on /admin pages.
//
// Fix: "Socket server did not execute the callback for setAttributes".
// Cause: the visitor info was re-sent every time the session object changed. NextAuth refreshes the
// session whenever the browser window regains focus (for example after the file-picker closes), so
// setAttributes ran again and again, and chat's socket sometimes does not answer a repeated call.
// Now: it is sent only when name/email really change, with a callback, inside try/catch.
import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import LoginModal from './LoginModal';

// Sends visitor info to Tawk.to at most once per distinct name+email.
function sendVisitor(lastSentRef, name, email) {
  const api = typeof window !== 'undefined' ? window.Tawk_API : null;
  if (!api || typeof api.setAttributes !== 'function') return;
  const key = `${name}|${email}`;
  if (lastSentRef.current === key) return;
  lastSentRef.current = key;
  try {
    api.setAttributes({ name, email }, function () {
      /* callback is required by Tawk.to; errors are ignored on purpose (chat info is not critical) */
    });
  } catch {
    /* never let the chat widget break the page */
  }
}

const TawkTo = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [showLogin, setShowLogin] = useState(false);
  const isAdminPath = router.pathname.startsWith('/admin');

  const userName = session?.user?.name || 'Bazaar Customer';
  const userEmail = session?.user?.email || '';
  const authed = status === 'authenticated' && !!session?.user;

  // The chat callbacks below live as long as the page, so they read the LATEST values from refs
  const statusRef = useRef(status);
  const visitorRef = useRef({ authed, userName, userEmail });
  const adminRef = useRef(isAdminPath);
  const lastSentRef = useRef('');
  useEffect(() => {
    statusRef.current = status;
    visitorRef.current = { authed, userName, userEmail };
  }, [status, authed, userName, userEmail]);

  // Inject tawk.to once. The script is intentionally NOT removed on cleanup: removing it and adding
  // it again (React strict mode in dev does exactly that) loads the chat twice.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (document.getElementById('tawk-to-script')) return;

    const propertyId = process.env.NEXT_PUBLIC_TAWKTO_PROPERTY_ID;
    const widgetId = process.env.NEXT_PUBLIC_TAWKTO_WIDGET_ID;

    if (!propertyId || !widgetId) {
      console.warn('TawkTo: Missing env vars');
      return;
    }

    window.Tawk_API = window.Tawk_API || {};
    window.Tawk_LoadStart = new Date();

    window.Tawk_API.onLoad = function () {
      const v = visitorRef.current;
      if (v.authed) sendVisitor(lastSentRef, v.userName, v.userEmail);
      if (adminRef.current && window.Tawk_API.hideWidget) window.Tawk_API.hideWidget();
    };

    // Guest clicks chat bubble -> minimize and show login modal
    window.Tawk_API.onChatMaximized = function () {
      if (statusRef.current !== 'authenticated') {
        if (window.Tawk_API.minimize) window.Tawk_API.minimize();
        setShowLogin(true);
      }
    };

    const script = document.createElement('script');
    script.id = 'tawk-to-script';
    script.async = true;
    script.src = `https://embed.tawk.to/${propertyId}/${widgetId}`;
    script.charset = 'UTF-8';
    // No crossorigin attribute: loading the chat script in CORS mode made the browser block it
    // whenever tawk.to answered without CORS headers (wrong id, domain not allowed, error page).

    const firstScript = document.getElementsByTagName('script')[0];
    firstScript.parentNode.insertBefore(script, firstScript);
  }, []); // Load once

  // Hide the chat bubble on admin pages, show it again elsewhere
  useEffect(() => {
    adminRef.current = isAdminPath;
    const api = typeof window !== 'undefined' ? window.Tawk_API : null;
    if (!api) return;
    if (isAdminPath) api.hideWidget?.();
    else api.showWidget?.();
  }, [isAdminPath]);

  // Update visitor info when the user logs in after the script has loaded.
  // Depends on plain strings (not the session object), so a focus refresh does not re-run it.
  useEffect(() => {
    if (!authed) return;
    sendVisitor(lastSentRef, userName, userEmail);
  }, [authed, userName, userEmail]);

  return <LoginModal isOpen={showLogin} onClose={() => setShowLogin(false)} />;
};

export default TawkTo;git add