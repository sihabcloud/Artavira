import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#0B2C5D',
          dark: '#082046',
          light: '#143F7E',
          soft: '#EBF1F9',
        },
        gold: {
          DEFAULT: '#F5A623',
          dark: '#D99100',
          light: '#FBC25E',
          soft: '#FEF7E6',
        },
        canvas: '#F4F6FA',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 10px -2px rgba(11, 44, 93, 0.06), 0 1px 3px rgba(11, 44, 93, 0.04)',
        elevated: '0 10px 30px -10px rgba(11, 44, 93, 0.14), 0 4px 10px -4px rgba(11, 44, 93, 0.06)',
        gold: '0 8px 24px -6px rgba(245, 166, 35, 0.35)',
      },
    },
  },
  plugins: [],
};

export default config;
