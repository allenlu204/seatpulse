/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        'sp-bg':          'var(--color-bg)',
        'sp-bg-muted':    'var(--color-bg-muted)',
        'sp-surface':     'var(--color-surface)',
        'sp-primary':     'var(--color-primary)',
        'sp-secondary':   'var(--color-secondary)',
        'sp-success':     'var(--color-success)',
        'sp-warning':     'var(--color-warning)',
        'sp-danger':      'var(--color-danger)',
        'sp-border':      'var(--color-border)',
        'sp-text':        'var(--color-text-primary)',
        'sp-text-muted':  'var(--color-text-secondary)',
      },
      fontFamily: {
        display: ['Playfair Display', 'Georgia', 'serif'],
        ui:      ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono:    ['JetBrains Mono', 'Fira Code', 'Courier New', 'monospace'],
      },
      maxWidth: {
        'sp-container': 'var(--max-width)',
        'sp-form':      'var(--form-max-width)',
      },
      height: {
        'sp-navbar': 'var(--navbar-height)',
        'sp-input':  'var(--input-height)',
        'sp-button': 'var(--button-height)',
      },
    },
  },
  plugins: [],
}
