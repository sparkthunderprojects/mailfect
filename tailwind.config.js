/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--bg)',
        surface: { DEFAULT: 'var(--surface)', 2: 'var(--surface-2)', 3: 'var(--surface-3)' },
        line: { DEFAULT: 'var(--border)', strong: 'var(--border-strong)' },
        ink: { 1: 'var(--text-1)', 2: 'var(--text-2)', 3: 'var(--text-3)' },
        brand: { DEFAULT: 'var(--accent)', strong: 'var(--accent-strong)', soft: 'var(--accent-soft)', 2: 'var(--accent-2)' },
        success: 'var(--success)', warning: 'var(--warning)', danger: 'var(--danger)', info: 'var(--info)',
        popover: { DEFAULT: 'var(--surface)', foreground: 'var(--text-1)' },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: { xl: '20px', lg: '14px', md: '10px', sm: '6px', pill: '999px' },
      boxShadow: { card: 'var(--shadow-card)', pop: 'var(--shadow-pop)' },
      keyframes: {
        'live-pulse': { '0%': { transform: 'scale(1)', opacity: '0.7' }, '70%,100%': { transform: 'scale(1.9)', opacity: '0' } },
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
      },
      animation: { 'live-pulse': 'live-pulse 2s ease-out infinite', shimmer: 'shimmer 1.6s linear infinite' },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
