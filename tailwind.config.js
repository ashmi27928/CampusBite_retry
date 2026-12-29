/** @type {import('tailwindcss').Config} */
export default {
  // Without this, hover colours stick after a tap on phones
  future: { hoverOnlyWhenSupported: true },
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        page: '#FFFFFF',
        wash: '#F6F6F8',
        line: '#E5E5EA',
        ink: {
          DEFAULT: '#1D1D24',
          soft: '#5C5D69',
        },
        // Dark enough for white text on it. Use primary-dark for text on primary-pale,
        // and primary-bright only for the logo and shapes.
        primary: {
          DEFAULT: '#CC4209',
          dark: '#A93506',
          pale: '#FFF2EA',
          bright: '#F2590D',
        },
        // Open, and ready to collect
        ready: '#15803D',
      },
      fontFamily: {
        sans: ['"Figtree Variable"', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgb(29 29 36 / 0.05), 0 6px 20px rgb(29 29 36 / 0.07)',
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
    },
  },
  plugins: [],
}
