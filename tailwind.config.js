/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#171614',
        paper: '#f7f5f0',
        sand: '#e8e1d5',
        gold: '#b28a52',
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'serif'],
        sans: ['"DM Sans"', 'sans-serif'],
      },
      boxShadow: { soft: '0 12px 40px rgba(27, 24, 20, .08)' },
    },
  },
  plugins: [],
};
