/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        tracker: {
          bg: 'var(--tracker-bg)',
          surface: 'var(--tracker-surface)',
          surfaceLight: 'var(--tracker-surface-light)',
          surfaceHover: 'var(--tracker-surface-hover)',
          border: 'var(--tracker-border)',
          accent: 'var(--tracker-accent)',
          accentHover: 'var(--tracker-accent-hover)',
          accentDim: 'var(--tracker-accent-dim)',
          accentLight: 'var(--tracker-accent-light)',
          text: 'var(--tracker-text)',
          textMuted: 'var(--tracker-text-muted)',
          textDim: 'var(--tracker-text-dim)',
          accentText: 'var(--tracker-accent-text)',
          success: '#10B981',
          danger: '#EF4444',
          warning: '#F59E0B',
        }
      }
    },
  },
  plugins: [],
}
