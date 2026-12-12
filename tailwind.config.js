/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // App theme, built around #23bf03. Red stays for errors / warnings.
        brand: {
          50: '#effee9',
          100: '#dbfccf',
          200: '#b9f9a3',
          300: '#8bf16b',
          400: '#4fdb26',
          500: '#23bf03',
          600: '#23bf03',
          700: '#1fa903',
          800: '#188404',
          900: '#136307',
          950: '#0a3a03',
        },
      },
    },
  },
  plugins: [],
}
