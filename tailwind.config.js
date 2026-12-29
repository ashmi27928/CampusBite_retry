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
      // Mango and plum carry the brand. Tints sit behind the food drawings.
      colors: {
        page: '#F8F4F7',
        line: '#E6DCE3',
        mango: '#FFC72C',
        leaf: '#1E6B3A',
        tint: { pink: '#FFD3C9', blue: '#D3E5F7', green: '#CDE9D0' },
        ink: {
          DEFAULT: '#2A0B20',
          soft: '#6B4F62',
        },
        primary: {
          DEFAULT: '#4B1238',
          dark: '#350A27',
        },
      },
      fontFamily: {
        sans: ['"Figtree Variable"', 'sans-serif'],
        display: ['Khand', 'sans-serif'],
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
    },
  },
  plugins: [],
}
