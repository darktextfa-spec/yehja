/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        vazir: ['Readex Pro', 'Tahoma', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#f0faf7', 100: '#dcf3ec', 200: '#bbe6d9', 300: '#8dd3c2',
          400: '#5cb8a6', 500: '#3d9c8c', 600: '#2e7d70', 700: '#27645a',
          800: '#22514a', 900: '#1f443e', 950: '#0e2723',
        },
        saffron: {
          300: '#ffd066', 400: '#fbbe3c', 500: '#f5a623', 600: '#e07f13', 700: '#b85d0e',
        },
        cream: '#faf8f4',
      },
      boxShadow: {
        card: '0 10px 30px -12px rgba(14, 39, 35, .25)',
        glow: '0 0 0 4px rgba(245,166,35,.35)',
      },
    },
  },
  plugins: [],
}
