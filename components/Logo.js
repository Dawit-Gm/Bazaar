// Destination in: components/Logo.js  (replaces the whole file)
//
// Brand mark drawn in code (no remote image): a market arch with a "B", plus the wordmark.
//   <Logo />                   arch + BAZAAR (header)
//   <Logo variant="wordmark" /> BAZAAR + tagline only (footer, emails)
import React from 'react';
import { useT } from '../utils/i18n';

export default function Logo({ variant = 'full', className = '' }) {
  const { t } = useT();
  return (
    <span className={`inline-flex items-center gap-3 text-ink ${className}`}>
      {variant === 'full' && (
        <svg width="30" height="34" viewBox="0 0 46 52" role="img" aria-label="Bazaar" className="flex-none">
          <path d="M4 50V22C4 11 12 3 23 3s19 8 19 19v28z" fill="none" stroke="#B45309" strokeWidth="2.5" />
          <text
            x="23"
            y="38"
            textAnchor="middle"
            fontFamily="var(--font-serif), Georgia, serif"
            fontSize="26"
            fill="currentColor"
          >
            B
          </text>
        </svg>
      )}
      <span className="flex flex-col leading-none">
        <span className="font-serif text-xl tracking-[0.2em] sm:text-2xl">BAZAAR</span>
        {variant === 'wordmark' && (
          <span className="mt-1.5 text-[0.625rem] uppercase leading-normal tracking-[0.28em] text-stone">{t('logo.tagline')}</span>
        )}
      </span>
    </span>
  );
}