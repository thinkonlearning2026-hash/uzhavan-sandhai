/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#003617',
          dark: '#001F0D',
          light: '#E3EFE6',
          container: '#1B4D2B',
        },
        leaf: {
          DEFAULT: '#3B6A02',
          container: '#B8F07F',
          'on-container': '#3F6E08',
        },
        accent: {
          DEFAULT: '#725C1C',
          dark: '#503D00',
          light: '#FBF2DD',
        },
        gold: '#C4A861',
        offwhite: '#F8FAF4',
      },
      fontFamily: {
        sans: ['Instrument Sans', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Alatsi', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 10px 0 rgba(22, 163, 74, 0.08)',
        soft: '0 4px 20px 0 rgba(0,0,0,0.06)',
      },
      borderRadius: {
        xl: '1rem',
        '2xl': '1.25rem',
      },
    },
  },
  plugins: [],
};
