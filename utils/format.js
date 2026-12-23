// Destination in : utils/format.js  (new file)
//
// Fixed "en-US" so the server and the browser print exactly the same text (no hydration mismatch).
const nf = new Intl.NumberFormat('en-US');

export function formatNumber(n) {
  const v = Number(n);
  return Number.isFinite(v) ? nf.format(v) : '';
}