// Destination in : components/LanguageSwitcher.js  (new file)
//
// Language links. The label "Language · ቋንቋ" is always shown in BOTH languages and the
// language names are written in their own script, so nobody gets stuck in a language they can't read.
//   variant="segmented"  EN | አማ        (desktop header)
//   variant="compact"    globe + the OTHER language (mobile header)
//   variant="labelled"   "LANGUAGE · ቋንቋ" + English / አማርኛ  (mobile menu, footer)
import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { GlobeAltIcon } from '@heroicons/react/24/outline';
import { useLocale } from '../utils/i18n';

const OPTIONS = [
  { code: 'en', short: 'EN', name: 'English' },
  { code: 'am', short: 'አማ', name: 'አማርኛ' },
];
const LABEL = 'Language · ቋንቋ';

// Next.js reads this cookie to open the site in the visitor's chosen language next time
const remember = (code) => {
  try {
    document.cookie = `NEXT_LOCALE=${code}; max-age=31536000; path=/; samesite=lax`;
  } catch (e) {}
};

export default function LanguageSwitcher({ variant = 'segmented', onNavigate }) {
  const router = useRouter();
  const locale = useLocale();

  const option = (o, className, content, ariaLabel) => (
    <Link
      key={o.code}
      href={router.asPath}
      locale={o.code}
      lang={o.code}
      hrefLang={o.code}
      aria-label={ariaLabel || o.name}
      aria-current={o.code === locale ? 'true' : undefined}
      onClick={() => {
        remember(o.code);
        if (onNavigate) onNavigate();
      }}
      className={className}
    >
      {content}
    </Link>
  );

  if (variant === 'compact') {
    const other = OPTIONS.find((o) => o.code !== locale);
    return option(
      other,
      'inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1.5 text-xs font-medium hover:bg-sand',
      <>
        <GlobeAltIcon className="h-4 w-4" aria-hidden="true" />
        {other.short}
      </>,
      `${LABEL}: ${other.name}`
    );
  }

  if (variant === 'labelled') {
    return (
      <div>
        <p className="eyebrow mb-2">{LABEL}</p>
        <div className="flex gap-2">
          {OPTIONS.map((o) =>
            option(
              o,
              `rounded-full border px-4 py-2 text-sm ${
                o.code === locale ? 'border-ink bg-ink text-ivory' : 'border-stone hover:bg-sand'
              }`,
              o.name
            )
          )}
        </div>
      </div>
    );
  }

  return (
    <div role="group" aria-label={LABEL} title={LABEL} className="inline-flex items-center rounded-full border border-line p-0.5 text-xs">
      <GlobeAltIcon className="ml-1.5 mr-0.5 h-4 w-4 text-stone" aria-hidden="true" />
      {OPTIONS.map((o) =>
        option(
          o,
          `rounded-full px-2.5 py-1 font-medium ${o.code === locale ? 'bg-ink text-ivory' : 'hover:bg-sand'}`,
          o.short
        )
      )}
    </div>
  );
}