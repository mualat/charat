/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      keyframes: {
        'wobble': {
          '0%, 100%': { transform: 'rotate(-2deg)' },
          '50%': { transform: 'rotate(2deg)' },
        },
      },
      animation: {
        'wobble': 'wobble 2s ease-in-out infinite',
      },
      colors: {
        'charat-pink': '#FF87BA',
        'charat-dark': '#3F3F3F',
        'charat-gray': '#EDEDED',
        'charat-lavender': '#D3BCE8',
        'charat-label': '#4A4A4A',
      },
      fontFamily: {
        'makinas': ['Makinas5', 'sans-serif'],
        'futura': ['FuturaPTLight', 'sans-serif'],
      },
      width: {
        '1396': '1396px',
        '700': '700px',
        '351': '351px',
        '315': '315px',
      },
      height: {
        '700': '700px',
      }
    },
  },
  plugins: [],
}
