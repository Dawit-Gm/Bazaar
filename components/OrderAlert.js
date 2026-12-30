// Destination in : components/OrderAlert.js  (NEW file)
//
// Slim banner shown under the top bar to a signed-in customer who has an order with a price
// waiting for their answer. Checks when the page opens, when the browser tab is focused again,
// and every 2 minutes. Hidden on /orders itself and on admin pages.
import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { useT } from '../utils/i18n';

export default function OrderAlert() {
  const { status } = useSession();
  const router = useRouter();
  const { t } = useT();
  const [count, setCount] = useState(0);
  const authed = status === 'authenticated';

  useEffect(() => {
    if (!authed) return undefined;
    let cancelled = false;
    const load = () =>
      axios
        .get('/api/orders/attention')
        .then(({ data }) => {
          if (!cancelled) setCount(Number(data?.count) || 0);
        })
        .catch(() => {});
    load();
    window.addEventListener('focus', load);
    const timer = setInterval(load, 120000);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', load);
      clearInterval(timer);
    };
  }, [authed]);

  if (!authed || count < 1 || router.pathname === '/orders' || router.pathname.startsWith('/admin')) return null;

  return (
    <div className="bg-clay px-4 py-2 text-center text-sm text-white" role="status">
      {t('account.quotedAlert')}{' '}
      <Link href="/orders" className="font-medium underline underline-offset-2">
        {t('account.quotedAlertLink')}
      </Link>
    </div>
  );
}