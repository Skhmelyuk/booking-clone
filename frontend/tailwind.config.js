/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        booking: {
          blue: {
            DEFAULT: '#396c95',
            light: '#5488b3',
            dark: '#275578',
          },
          yellow: {
            DEFAULT: '#a8d8ff',
            hover: '#e5a800',
          },
          badge3d: {
            DEFAULT: '#008009',
            light: '#e8f5e9',
          },
          surface: '#f5f5f5',
          border: '#e7e7e7',
          text: '#1a1a1a',
        },
      },
      fontFamily: {
        sans: [
          'Manrope Variable',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
