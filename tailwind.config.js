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
          600: '#795548',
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
