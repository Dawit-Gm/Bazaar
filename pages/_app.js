// Destination in: pages/_app.js  (replaces the whole file)
import '../styles/globals.css';
import { SessionProvider } from 'next-auth/react';
import { StoreProvider } from '../utils/Store';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Script from 'next/script';
import TawkTo from '../components/TawkTo';
import RememberSocialUser from '../components/RememberSocialUser';
import { Fraunces, Inter, Noto_Serif_Ethiopic, Noto_Sans_Ethiopic } from 'next/font/google';

// Fonts are self-hosted by next/font (no render-blocking request to Google). The Ethiopic
// fonts are fallbacks so Amharic text matches the Latin fonts in weight and style.
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const notoSerifEthiopic = Noto_Serif_Ethiopic({ subsets: ['ethiopic'], variable: '--font-serif-et', display: 'swap' });
const notoSansEthiopic = Noto_Sans_Ethiopic({ subsets: ['ethiopic'], variable: '--font-sans-et', display: 'swap' });
const fontVars = [fraunces, inter, notoSerifEthiopic, notoSansEthiopic].map((f) => f.variable).join(' ');

function MyApp({ Component, pageProps: { session, ...pageProps } }) {
  const { locale } = useRouter();
  return (
    <>
      <Head>
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <meta name="theme-color" content="#FAF8F5" />
      </Head>

      {/* Google Identity Services for One Tap */}
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
      />

      <div lang={locale} className={`${fontVars} font-sans`}>
        <SessionProvider session={session}>
          <StoreProvider>
            <RememberSocialUser />
            <TawkTo />
            <Component {...pageProps} />
          </StoreProvider>
        </SessionProvider>
      </div>
    </>
  );
}

export default MyApp;