// Destination in : utils/i18n.js  (new file)
//
// Tiny translation helper (no extra package).
//   const { t, locale } = useT();
//   t('cart.title')                      -> "Your cart" / "ጋሪዎ"
//   t('cart.open', { count: 3 })         -> fills {count}
// A missing Amharic key falls back to English; a key missing everywhere shows the key itself.
import { useCallback } from 'react';
import { useRouter } from 'next/router';
import en from '../locales/en';
import am from '../locales/am';
import { formatNumber } from './format';

export const LOCALES = ['en', 'am'];

// Amharic pages are hidden from Google (noindex, not in the sitemap) until every customer page
// is translated. Switch to true in the final batch.
export const AM_INDEXABLE = false;

const dictionaries = { en, am };

const lookup = (dict, key) =>
  key.split('.').reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), dict);

export function translate(locale, key, vars) {
  let text = lookup(dictionaries[locale] || en, key);
  if (typeof text !== 'string') text = lookup(en, key);
  if (typeof text !== 'string') return key;
  if (vars) text = text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
  return text;
}

export function useLocale() {
  const { locale } = useRouter();
  return locale === 'am' ? 'am' : 'en';
}

export function useT() {
  const locale = useLocale();
  const t = useCallback((key, vars) => translate(locale, key, vars), [locale]);
  return { t, locale };
}

/** 1500 -> "ETB 1,500" (English) or "1,500 ብር" (Amharic). */
export function formatPrice(amount, locale) {
  const value = formatNumber(amount);
  return locale === 'am' ? `${value} ብር` : `ETB ${value}`;
}

/** Path with the language prefix: ('/search','am') -> '/am/search', ('/','am') -> '/am'. */
export function localePath(path, locale) {
  if (locale !== 'am') return path;
  return path === '/' ? '/am' : `/am${path}`;
}