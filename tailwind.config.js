// Destination in: tailwind.config.js  (replaces the whole file)
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      screens: {
        xxs: '320px',
      },
      colors: {
        ivory: '#FAF8F5', // page background
        sand: '#F3EFE9', // alternate sections, image placeholders
        line: '#E7E2DA', // decorative dividers only (not for text or input borders)
        stone: '#78716C', // secondary text, input borders (4.5:1 on ivory)
        ink: '#1C1917', // text and primary buttons (16.5:1 on ivory)
        clay: {
          DEFAULT: '#B45309', // accent: links, badges, highlights (4.7:1 on ivory)
          dark: '#9A3F0B', // hover (white text on it 6.8:1)
          tint: '#F6E9DC', // soft accent background
        },
        success: '#166534',
        danger: '#9F1239',
      },
      fontFamily: {
        // The CSS variables are created by next/font in pages/_app.js. The Ethiopic fonts are
        // fallbacks, so Amharic product names get matching glyphs (Fraunces and Inter have none).
        serif: ['var(--font-serif)', 'var(--font-serif-et)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'var(--font-sans-et)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      keyframes: {
        'drawer-in': { from: { transform: 'translateX(100%)' }, to: { transform: 'translateX(0)' } },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
      },
      animation: {
        'drawer-in': 'drawer-in 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        'fade-in': 'fade-in 200ms ease-out',
      },
    },
  },
  plugins: [],
};