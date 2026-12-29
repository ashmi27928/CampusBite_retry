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
        page: '#E8EBED',
        ink: {
          DEFAULT: '#1B2226',
          soft: '#465056',
          muted: '#5C676D',
        },
        // 500 is the brand colour and takes ink text; 700 is for orange text on light surfaces
        orange: {
          500: '#F47B38',
          600: '#E66A26',
          700: '#A8460C',
        },
        green: {
          700: '#17694A',
        },
        red: {
          700: '#A92B2B',
        },
      },
      fontFamily: {
        sans: ['Anek Latin Variable', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
