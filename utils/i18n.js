// Destination in: utils/i18n.js  (replaces the whole file)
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

// ---- Product names ------------------------------------------------------------------------
// A product has `name` (English; older products may hold "English name + Amharic name" in one
// text) and an optional `nameAm`. These helpers pick what to show for the visitor's language.
const hasLatin = (s) => /\p{Script=Latin}/u.test(s);
const hasEthiopic = (s) => /\p{Script=Ethiopic}/u.test(s);
const KEEP = '\\d\\s!"#$%&\'()*+,\\-./:;<=>?@[\\]^_`{|}~';
const pick = (name, script) => (name.match(new RegExp(`[\\p{Script=${script}}${KEEP}]`, 'gu')) || []).join('').trim();

/** { title, subtitle }: the main name and, when both languages exist, the other one beneath it. */
export function productNames(product, locale) {
  const name = String((product && product.name) || '').trim();
  const nameAm = String((product && product.nameAm) || '').trim();
  const en = hasLatin(name) ? pick(name, 'Latin') : '';
  const am = nameAm || (hasEthiopic(name) ? pick(name, 'Ethiopic') : '');
  if (locale === 'am') {
    return { title: am || en || name, subtitle: am && en ? en : '' };
  }
  return { title: en || am || name, subtitle: en && am ? am : '' };
}

/** Description in the visitor's language, falling back to English. */
export function productDescription(product, locale) {
  const am = String((product && product.descriptionAm) || '').trim();
  return locale === 'am' && am ? am : (product && product.description) || '';
}