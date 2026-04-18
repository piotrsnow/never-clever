/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#7c5cff',
          dark: '#5b3df0',
          light: '#a78bfa',
          bg: '#0b0c1a',
        },
        accent: {
          DEFAULT: '#22d3ee',
          pink: '#f472b6',
          gold: '#fbbf24',
        },
        surface: {
          DEFAULT: '#070815',
          card: '#0f1124',
          elev: '#171a32',
          border: '#23264a',
        },
      },
      fontFamily: {
        sans: ['"Inter"', '"Helvetica Neue"', 'Arial', 'sans-serif'],
        display: ['"Space Grotesk"', '"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      backgroundImage: {
        'mesh-radial':
          'radial-gradient(1200px 600px at 12% -10%, rgba(124,92,255,0.30), transparent 60%), radial-gradient(900px 500px at 100% 0%, rgba(34,211,238,0.18), transparent 60%), radial-gradient(800px 600px at 50% 110%, rgba(244,114,182,0.16), transparent 60%)',
        'brand-gradient':
          'linear-gradient(135deg, #7c5cff 0%, #22d3ee 100%)',
      },
      boxShadow: {
        glow: '0 0 40px -10px rgba(124,92,255,0.55)',
        'glow-cyan': '0 0 40px -10px rgba(34,211,238,0.55)',
      },
      keyframes: {
        'gradient-pan': {
          '0%, 100%': { 'background-position': '0% 50%' },
          '50%': { 'background-position': '100% 50%' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        'spin-slow': {
          to: { transform: 'rotate(360deg)' },
        },
      },
      animation: {
        'gradient-pan': 'gradient-pan 8s ease infinite',
        float: 'float 4s ease-in-out infinite',
        'spin-slow': 'spin-slow 22s linear infinite',
      },
    },
  },
  plugins: [],
};
