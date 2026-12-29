/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        orange: {
          500: '#F47B38',
        },
        charcoal: {
          900: '#252525',
        },
        cream: {
          50: '#FFF8F0',
        },
        brown: {
          50: '#FDF6F0',
          100: '#F3E5D8',
          400: '#8D6E63',
          500: '#856558',
          600: '#795548',
          700: '#5D4037',
          900: '#3E2723',
        },
        green: {
          500: '#239B72',
        },
        red: {
          500: '#DC4545',
        },
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
