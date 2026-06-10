import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: '#0f0f17',
          1: '#1a1a2e',
          2: '#1e1e30',
          3: '#252540',
        },
      },
    },
  },
  plugins: [],
};

export default config;
