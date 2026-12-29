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
      // The colours of a gas stove. Ember is only for food that is ready.
      colors: {
        page: '#FFFFFF',
        steel: '#E8ECF2',
        line: '#C6CEDA',
        ember: '#FF6A1A',
        ink: {
          DEFAULT: '#121829',
          soft: '#4C566C',
        },
        primary: {
          DEFAULT: '#1F3FE0',
          dark: '#1730B4',
          pale: '#C3D1FF',
        },
      },
      fontFamily: {
        sans: ['"Figtree Variable"', 'sans-serif'],
        display: ['"Anybody Variable"', 'sans-serif'],
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
    },
  },
  plugins: [],
}
