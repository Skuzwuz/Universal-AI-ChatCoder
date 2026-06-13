/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./client/src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: '#0d0d0d',
          surface: '#141414',
          elevated: '#1c1c1c',
          hover: '#222222',
        },
        border: {
          DEFAULT: '#2a2a2a',
          subtle: '#1f1f1f',
        },
        accent: {
          DEFAULT: '#3b82f6',
          hover: '#2563eb',
        },
        muted: '#6b7280',
      },
      fontFamily: {
        sans: ['Geist', 'system-ui', 'sans-serif'],
        mono: ['Geist Mono', 'monospace'],
      },
      typography: {
        invert: {
          css: {
            '--tw-prose-body': '#d1d5db',
            '--tw-prose-headings': '#f9fafb',
            '--tw-prose-links': '#3b82f6',
            '--tw-prose-code': '#f9fafb',
            '--tw-prose-pre-bg': '#1c1c1c',
            '--tw-prose-quotes': '#9ca3af',
            '--tw-prose-bold': '#f9fafb',
          },
        },
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
}
