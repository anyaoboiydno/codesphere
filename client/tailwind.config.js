/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Фірмовий «волошковий» синій із макета авторизації (Рисунок 4.1)
        brand: {
          50: '#eef2ff',
          100: '#e0e8ff',
          200: '#c6d3ff',
          300: '#a3b6fb',
          400: '#8097f3',
          500: '#5f7de8',
          600: '#4b64d3',
          700: '#3e51b0',
          800: '#364490',
          900: '#2e3a73',
        },
        // Темна «чорнильна» палітра робочого простору (Рисунок 4.3)
        ink: {
          950: '#0a0e1a',
          900: '#0f1424',
          800: '#151b2e',
          700: '#1c2440',
          600: '#2a3454',
          500: '#3b4668',
          400: '#5d6a8f',
          300: '#8d98b8',
          200: '#b9c1d9',
          100: '#dde2f0',
        },
      },
      fontFamily: {
        sans: ['"Manrope Variable"', 'ui-sans-serif', 'system-ui', '-apple-system', '"Segoe UI"', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(31, 39, 64, 0.04), 0 10px 30px -18px rgba(31, 39, 64, 0.25)',
        panel: '0 30px 80px -30px rgba(62, 81, 176, 0.35)',
      },
    },
  },
  plugins: [],
};
