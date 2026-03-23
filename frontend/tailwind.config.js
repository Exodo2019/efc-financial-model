/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#040d1a',
          900: '#0A1628',
          800: '#0f2040',
          700: '#152a52',
          600: '#1E3A5F',
          500: '#2a4d7a',
          400: '#3a6094',
        },
        gold: {
          300: '#f0d080',
          400: '#e0ba50',
          500: '#C9A84C',
          600: '#b8932a',
          700: '#9a7820',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
}
