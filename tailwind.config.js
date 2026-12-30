/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#18181b',
        paper: '#fafafa'
      },
      maxWidth: {
        app: '1180px'
      }
    }
  },
  plugins: []
}
