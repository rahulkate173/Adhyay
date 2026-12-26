/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        quest: {
          orange: '#EA580C',
          blue: '#2563EB',
          green: '#16A34A',
        },
      },
    },
  },
  plugins: [],
}
