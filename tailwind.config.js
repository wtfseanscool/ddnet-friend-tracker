/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ddnet: {
          primary: '#4A90E2',
          secondary: '#7ED321',
          accent: '#F5A623',
          danger: '#ef4444', // Muted red that fits purple theme
          dark: '#1A1A1A',
          light: '#F8F9FA',
          gray: {
            100: '#F5F5F5',
            200: '#EEEEEE',
            300: '#E0E0E0',
            400: '#BDBDBD',
            500: '#9E9E9E',
            600: '#757575',
            700: '#616161',
            800: '#424242',
            900: '#212121',
          },
        },
        // Purple-tinted dark theme
        dark: {
          bg: {
            primary: '#1a1a22', // Dark with noticeable purple undertone
            secondary: '#1e1e28', // Slightly lighter with stronger purple tint
            tertiary: '#22222d', // Panel backgrounds with clear purple hint
            elevated: '#262633', // Elevated surfaces
          },
          surface: {
            primary: '#1e1e28', // Primary surface with purple tint
            secondary: '#22222d', // Secondary surface
            tertiary: '#262633', // Tertiary surface (cards)
            hover: '#2a2a38', // Hover states with purple undertone
          },
          border: {
            primary: '#2a2a38', // Primary borders (purple-gray)
            secondary: '#32323f', // Secondary borders
            accent: '#6366f1', // Accent borders (muted purple)
          },
          text: {
            primary: '#e4e4e7', // Primary text (warm white)
            secondary: '#a8a8b3', // Secondary text (purple-tinted gray)
            tertiary: '#7a7a85', // Tertiary text (medium purple-gray)
            muted: '#5a5a65', // Muted text (dark purple-gray)
          },
          accent: {
            primary: '#8b5cf6', // Primary accent (muted purple)
            secondary: '#a78bfa', // Secondary accent (lighter purple)
            tertiary: '#c4b5fd', // Tertiary accent (very light purple)
            hover: '#7c3aed', // Hover accent (darker purple)
          },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'bounce-subtle': 'bounceSubtle 0.4s ease-in-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        bounceSubtle: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.05)' },
        },
      },
    },
  },
  plugins: [],
};
