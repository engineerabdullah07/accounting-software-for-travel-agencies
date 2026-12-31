/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FAF8F4',
          100: '#F7F4EE',
          200: '#EFECE6',
          300: '#E2DDD4',
          400: '#B8B0A4',
          500: '#78716C',
          600: '#57534E',
          700: '#44403C',
          800: '#292524',
          900: '#1C1917',
          950: '#141210',
        },
        gold: {
          50: '#FBF9F4',
          100: '#F5EFE1',
          200: '#E8DBC0',
          300: '#D8C294',
          400: '#C4A35E',
          500: '#A67C2E',
          600: '#8A641E',
          700: '#6B4E15',
        },
        sage: {
          50: '#F2F7F4',
          100: '#E1ECE6',
          500: '#2D6A4F',
          600: '#1B5E43',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        'creamy': '0 1px 2px rgba(28, 25, 23, 0.05)',
        'creamy-lg': '0 8px 24px -4px rgba(28, 25, 23, 0.08), 0 2px 6px -1px rgba(28, 25, 23, 0.04)',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-up': 'slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      }
    },
  },
  plugins: [],
}
