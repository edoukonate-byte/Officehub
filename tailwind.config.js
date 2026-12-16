// To change the brand violet, edit the `brand` scale below (one place for the whole app).
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { brand: { DEFAULT: '#5b3ae8', 50: '#f6f3ff', 100: '#ece6ff', 200: '#d9ccff', 500: '#6d4cf0', 600: '#5b3ae8', 700: '#4a2cc9' } },
    fontFamily: { sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'Inter', '"Segoe UI"', 'system-ui', 'sans-serif'] },
  } },
  plugins: [],
}
