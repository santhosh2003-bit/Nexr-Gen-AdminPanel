/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand palette — kept in sync with the mobile app (theme/colors.ts).
        primary: '#00509D',
        primaryDark: '#003B75',
        accent: '#0066C4',
        bg: '#F5F8F7',
        surface: '#FFFFFF',
        card: '#FFFFFF',
        ink: '#0F1B18',
        muted: '#5B726B',
        line: '#E3EAE8',
        danger: '#E11D48',
        warning: '#D97706',
        success: '#059669',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
