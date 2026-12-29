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
      // Palette and fonts: UI/UX Pro Max, "Restaurant/Food Service"
      colors: {
        page: '#FEF2F2',
        line: '#FECACA',
        ink: {
          DEFAULT: '#450A0A',
          soft: '#475569',
        },
        primary: {
          DEFAULT: '#DC2626',
          dark: '#B91C1C',
        },
        secondary: '#F87171',
        gold: '#A16207',
        green: {
          700: '#17694A',
        },
      },
      fontFamily: {
        sans: ['Karla Variable', 'sans-serif'],
        display: ['Playfair Display SC', 'serif'],
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
    },
  },
  plugins: [],
}
