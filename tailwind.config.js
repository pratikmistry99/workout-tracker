/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './components/**/*.{js,jsx}', './hooks/**/*.{js,jsx}', './data/**/*.{js,jsx}', './lib/**/*.{js,jsx}', './*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        ink: { DEFAULT: '#060607', 900: '#0c0c0e', 800: '#141417', 700: '#1c1c20' },
      },
    },
  },
  plugins: [],
};
