// Destination in : components/Layout.js  (replaces the whole file)
//
// Site shell: announcement bar, sticky header (logo, nav, search, language, account, cart), cart drawer, footer.
// Texts come from locales/en.js and locales/am.js through useT().
// Chat (Tawk.to) is mounted once in _app.js, not here.
import { signOut, useSession } from 'next-auth/react';
import Link from 'next/link';
import Cookies from 'js-cookie';
import React, { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useRouter } from 'next/router';
import Head from 'next/head';
import {
  Bars3Icon,
  MagnifyingGlassIcon,
  ShoppingBagIcon,
  UserIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { Store } from '../utils/Store';
import { SITE_URL } from '../utils/site';
import { useT, localePath, AM_INDEXABLE } from '../utils/i18n';
import Logo from './Logo';
import CartDrawer from './CartDrawer';
import LanguageSwitcher from './LanguageSwitcher';
import OrderAlert from './OrderAlert';
import { SITE } from './siteInfo';

const NAV = [
  { key: 'nav.shop', href: '/search' },
  { key: 'nav.about', href: '/about' },
  { key: 'nav.contact', href: '/contact' },
];

export default function Layout({ children, title }) {
  const { data: session } = useSession();
  const { state, dispatch } = useContext(Store);
  const { cart } = state;
  const router = useRouter();
  const { t, locale } = useT();
  const isAdminRoute = router.pathname.startsWith('/admin');

  // The cart lives in the browser (localStorage), so the server always renders 0. `isClient` is
  // false on the server and during hydration, then true: no hydration mismatch, no setState in an effect.
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const cartItemsCount = isClient ? cart.cartItems.reduce((a, c) => a + c.quantity, 0) : 0;

  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const userMenuRef = useRef(null);

  const logoutClickHandler = () => {
    Cookies.remove('cart');
    dispatch({ type: 'CART_RESET' });
    signOut({ callbackUrl: localePath('/login', locale) });
  };

  const submitHandler = (e) => {
    e.preventDefault();
    setMenuOpen(false);
    router.push(`/search?query=${encodeURIComponent(query)}`);
  };

  // Close menus and the drawer on navigation
  useEffect(() => {
    const close = () => {
      setMenuOpen(false);
      setUserMenuOpen(false);
      setCartOpen(false);
    };
    router.events.on('routeChangeStart', close);
    return () => router.events.off('routeChangeStart', close);
  }, [router.events]);

  // Click outside / Escape closes the account menu
  useEffect(() => {
    const onDown = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const closeCart = React.useCallback(() => setCartOpen(false), []);

  const initial = (session?.user?.name || session?.user?.email || '?').charAt(0).toUpperCase();
  const userLinks = [
    { label: t('account.profile'), href: '/profile' },
    { label: t('account.orders'), href: '/orders' },
    ...(session?.user?.isAdmin ? [{ label: t('account.admin'), href: '/admin/dashboard' }] : []),
  ];

  // Search engines: admin pages are never indexed; Amharic pages stay hidden until the Amharic
  // site is complete (AM_INDEXABLE in utils/i18n.js); then each page points to its other-language twin.
  const robots = isAdminRoute ? 'noindex,nofollow' : locale === 'am' && !AM_INDEXABLE ? 'noindex,follow' : null;
  const pagePath = router.asPath.split('#')[0].split('?')[0] || '/';
  const alternates = !isAdminRoute && AM_INDEXABLE;

  const searchForm = (idSuffix) => (
    <form onSubmit={submitHandler} role="search" className="relative w-full">
      <label htmlFor={`site-search-${idSuffix}`} className="sr-only">
        {t('search.label')}
      </label>
      <input
        id={`site-search-${idSuffix}`}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('search.placeholder')}
        className="!rounded-full !bg-sand !py-2 !pl-4 !pr-11"
      />
      <button
        type="submit"
        aria-label={t('search.submit')}
        className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full p-2 text-ink hover:bg-line"
      >
        <MagnifyingGlassIcon className="h-5 w-5" />
      </button>
    </form>
  );

  return (
    <>
      <Head>
        {title && <title>{`${title} | Bazaar`}</title>}
        {robots && <meta name="robots" content={robots} key="robots" />}
        {alternates && <link rel="alternate" hrefLang="en" href={`${SITE_URL}${pagePath}`} key="hl-en" />}
        {alternates && <link rel="alternate" hrefLang="am" href={`${SITE_URL}${localePath(pagePath, 'am')}`} key="hl-am" />}
        {alternates && <link rel="alternate" hrefLang="x-default" href={`${SITE_URL}${pagePath}`} key="hl-x" />}
      </Head>
      <ToastContainer position="bottom-center" limit={1} />

      <div className="flex min-h-screen flex-col bg-ivory text-ink">
        {!isAdminRoute && (
          <div className="bg-ink px-4 py-2 text-center text-xs tracking-wide text-ivory">
            {t('announce.cod')} <span className="mx-2 text-stone">|</span>
            <span className="hidden sm:inline">{t('announce.deliveryLong')}</span>
            <span className="sm:hidden">{t('announce.deliveryShort')}</span>
          </div>
        )}

        <OrderAlert />

        <header className="sticky top-0 z-40 border-b border-line bg-ivory/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
            <button
              className="-ml-2 rounded p-2 hover:bg-sand md:hidden"
              aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <XMarkIcon className="h-6 w-6" /> : <Bars3Icon className="h-6 w-6" />}
            </button>

            <Link href="/" aria-label={t('nav.home')} className="mr-auto md:mr-0">
              <Logo />
            </Link>

            <nav aria-label={t('nav.main')} className="ml-6 hidden items-center gap-7 md:flex">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm tracking-wide transition-colors hover:text-clay ${
                    router.pathname === item.href ? 'text-clay' : ''
                  }`}
                >
                  {t(item.key)}
                </Link>
              ))}
            </nav>

            <div className="mx-4 hidden max-w-sm flex-1 md:block lg:ml-auto">{searchForm('desktop')}</div>

            <div className="flex items-center gap-1 md:ml-0">
              <div className="hidden lg:block">
                <LanguageSwitcher variant="segmented" />
              </div>
              <div className="lg:hidden">
                <LanguageSwitcher variant="compact" />
              </div>

              {session?.user ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    onClick={() => setUserMenuOpen((v) => !v)}
                    aria-label={t('account.menu')}
                    aria-expanded={userMenuOpen}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-sm font-medium text-ivory hover:bg-clay-dark"
                  >
                    {initial}
                  </button>
                  {userMenuOpen && (
                    <div className="absolute right-0 top-full z-50 mt-2 w-48 rounded-md border border-line bg-white py-1 shadow-lg">
                      <p className="truncate border-b border-line px-4 py-2 text-xs text-stone">
                        {session.user.name || session.user.email}
                      </p>
                      {userLinks.map((item) => (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setUserMenuOpen(false)}
                          className="block px-4 py-2 text-sm hover:bg-sand"
                        >
                          {item.label}
                        </Link>
                      ))}
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          logoutClickHandler();
                        }}
                        className="block w-full px-4 py-2 text-left text-sm hover:bg-sand"
                      >
                        {t('account.logout')}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  href="/login"
                  className="flex items-center gap-1.5 rounded p-2 text-sm hover:bg-sand"
                  aria-label={t('account.loginOrRegister')}
                >
                  <UserIcon className="h-6 w-6" />
                  <span className="hidden lg:inline">{t('account.login')}</span>
                </Link>
              )}

              <button
                onClick={() => setCartOpen(true)}
                aria-label={t('cart.open', { count: cartItemsCount })}
                className="relative rounded p-2 hover:bg-sand"
              >
                <ShoppingBagIcon className="h-6 w-6" />
                {cartItemsCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-clay px-1 text-[0.6875rem] font-medium text-white">
                    {cartItemsCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Mobile: search row + menu panel */}
          <div className="px-4 pb-3 md:hidden">{searchForm('mobile')}</div>
          {menuOpen && (
            <nav aria-label={t('nav.mobile')} className="border-t border-line bg-ivory px-4 py-2 md:hidden">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="block border-b border-line py-3 font-serif text-lg"
                >
                  {t(item.key)}
                </Link>
              ))}
              {!session?.user && (
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="block border-b border-line py-3 font-serif text-lg"
                >
                  {t('account.loginOrRegister')}
                </Link>
              )}
              <div className="py-4">
                <LanguageSwitcher variant="labelled" onNavigate={() => setMenuOpen(false)} />
              </div>
            </nav>
          )}
        </header>

        <CartDrawer open={cartOpen} onClose={closeCart} />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>

        {isAdminRoute ? (
          <footer className="border-t border-line py-4 text-center text-xs text-stone">
            Copyright © 2026 Bazaar
          </footer>
        ) : (
          <footer className="mt-12 border-t border-line bg-sand">
            <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
              <div className="md:col-span-1">
                <Logo variant="wordmark" />
                <p className="mt-4 text-sm leading-relaxed text-stone">{t('footer.tagline')}</p>
                <div className="mt-6">
                  <LanguageSwitcher variant="labelled" />
                </div>
              </div>

              <div>
                <h3 className="eyebrow mb-4 !font-sans">{t('footer.shop')}</h3>
                <ul className="space-y-2 text-sm">
                  <li><Link href="/search" className="hover:text-clay">{t('footer.allProducts')}</Link></li>
                  <li><Link href="/orders" className="hover:text-clay">{t('footer.myOrders')}</Link></li>
                  <li><Link href="/profile" className="hover:text-clay">{t('footer.myAccount')}</Link></li>
                  <li><Link href="/about" className="hover:text-clay">{t('footer.about')}</Link></li>
                </ul>
              </div>

              <div>
                <h3 className="eyebrow mb-4 !font-sans">{t('footer.how')}</h3>
                <ol className="list-inside list-decimal space-y-2 text-sm text-stone">
                  <li>{t('footer.step1')}</li>
                  <li>{t('footer.step2')}</li>
                  <li>{t('footer.step3')}</li>
                </ol>
              </div>

              <div>
                <h3 className="eyebrow mb-4 !font-sans">{t('footer.visit')}</h3>
                <address className="space-y-2 text-sm not-italic">
                  <p className="text-stone">
                    {(locale === 'am' ? SITE.addressLinesAm : SITE.addressLines).map((l) => (
                      <span key={l} className="block">{l}</span>
                    ))}
                  </p>
                  <p><a href={`tel:${SITE.phoneIntl}`} className="hover:text-clay">{SITE.phone}</a></p>
                  <p><a href={`mailto:${SITE.email}`} className="hover:text-clay">{SITE.email}</a></p>
                  {(locale === 'am' ? SITE.hoursAm || SITE.hours : SITE.hours) && (
                    <p className="text-stone">{locale === 'am' ? SITE.hoursAm || SITE.hours : SITE.hours}</p>
                  )}
                </address>
              </div>
            </div>
            <div className="border-t border-line py-4 text-center text-xs text-stone">{t('footer.copyright')}</div>
          </footer>
        )}
      </div>
    </>
  );
}