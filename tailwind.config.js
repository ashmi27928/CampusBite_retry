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
      // Steel, banana leaf and ink. Food colours stay inside the Plate drawing.
      colors: {
        page: '#F3F5F3',
        line: '#DCE1DD',
        ink: {
          DEFAULT: '#18211C',
          soft: '#55605A',
        },
        primary: {
          DEFAULT: '#1B5E34',
          dark: '#134526',
        },
      },
      fontFamily: {
        sans: ['Mukta', 'sans-serif'],
        display: ['"Baloo 2 Variable"', 'sans-serif'],
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
    },
  },
  plugins: [],
}
