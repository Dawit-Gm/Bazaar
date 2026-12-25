// Destination in: scripts/check-i18n.js  (new file)
//
// Run:  npm run check:i18n
// (add to package.json "scripts":   "check:i18n": "node scripts/check-i18n.js" )
// Fails if locales/en.js and locales/am.js do not have exactly the same keys, and lists
// Amharic values that are still identical to the English text.
const en = require('../locales/en');
const am = require('../locales/am');

const flatten = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([key, value]) =>
    value && typeof value === 'object' ? flatten(value, `${prefix}${key}.`) : [[`${prefix}${key}`, value]]
  );

const enMap = new Map(flatten(en));
const amMap = new Map(flatten(am));

const missingInAm = [...enMap.keys()].filter((k) => !amMap.has(k));
const extraInAm = [...amMap.keys()].filter((k) => !enMap.has(k));
const sameText = [...enMap.entries()].filter(([k, v]) => amMap.get(k) === v && !k.startsWith('lang.'));
const placeholderMismatch = [...enMap.entries()].filter(([k, v]) => {
  if (!amMap.has(k)) return false;
  const get = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join();
  return get(v) !== get(amMap.get(k));
});

let failed = false;
if (missingInAm.length) {
  failed = true;
  console.error('Missing in am.js:\n  ' + missingInAm.join('\n  '));
}
if (extraInAm.length) {
  failed = true;
  console.error('In am.js but not in en.js:\n  ' + extraInAm.join('\n  '));
}
if (placeholderMismatch.length) {
  failed = true;
  console.error('{placeholders} differ between languages:\n  ' + placeholderMismatch.map(([k]) => k).join('\n  '));
}
if (sameText.length) {
  console.warn('Warning, Amharic text still equals English:\n  ' + sameText.map(([k]) => k).join('\n  '));
}

console.log(`${enMap.size} English keys, ${amMap.size} Amharic keys.`);
process.exit(failed ? 1 : 0);