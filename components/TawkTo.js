// Destination in: components/TawkTo.js  (replaces the whole file)
//
// Mounted ONCE, in pages/_app.js (it must NOT also be in Layout.js: a second copy inserted the
// chat script twice, and mounting it per page reloaded the widget on every navigation).
// It hides itself on /admin pages.
import { useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/router';
import LoginModal from './LoginModal';

const TawkTo = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [showLogin, setShowLogin] = useState(false);
  const isAdminPath = router.pathname.startsWith('/admin');

  // The chat callbacks below live as long as the page, so they read the LATEST values from refs
  const statusRef = useRef(status);
  const sessionRef = useRef(session);
  const adminRef = useRef(isAdminPath);
  useEffect(() => {
    statusRef.current = status;
    sessionRef.current = session;
  }, [status, session]);

  // Inject tawk.to once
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
      const user = sessionRef.current?.user;
      if (user && window.Tawk_API.setAttributes) {
        window.Tawk_API.setAttributes({
          name: user.name || 'Bazaar Customer',
          email: user.email || '',
        });
      }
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
    script.setAttribute('crossorigin', '*');

    const firstScript = document.getElementsByTagName('script')[0];
    firstScript.parentNode.insertBefore(script, firstScript);

    return () => {
      const existing = document.getElementById('tawk-to-script');
      if (existing) existing.remove();
    };
  }, []); // Load once

  // Hide the chat bubble on admin pages, show it again elsewhere
  useEffect(() => {
    adminRef.current = isAdminPath;
    const api = typeof window !== 'undefined' ? window.Tawk_API : null;
    if (!api) return;
    if (isAdminPath) api.hideWidget?.();
    else api.showWidget?.();
  }, [isAdminPath]);

  // Update tawk.to visitor info when the user logs in after the script is loaded
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (status !== 'authenticated' || !session?.user) return;
    if (!window.Tawk_API?.setAttributes) return;

    window.Tawk_API.setAttributes({
      name: session.user.name || 'Bazaar Customer',
      email: session.user.email || '',
    });
  }, [status, session]);

  return <LoginModal isOpen={showLogin} onClose={() => setShowLogin(false)} />;
};

export default TawkTo;