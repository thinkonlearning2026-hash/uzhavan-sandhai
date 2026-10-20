/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#16A34A',
          dark: '#15803D',
          light: '#DCFCE7',
        },
      },
      fontFamily: {
        mono: ['"Courier New"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
