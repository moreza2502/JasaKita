import type { Config } from 'tailwindcss';

// Semua warna diambil dari CSS variables (lihat src/app/globals.css) agar Mode Terang & Gelap Teduh konsisten.
const ch = (v: string) => `rgb(var(${v}) / <alpha-value>)`;

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: ch('--bg'),
        card: ch('--card'),
        line: ch('--line'),
        muted: ch('--muted-bg'),
        ink: { DEFAULT: ch('--ink'), muted: ch('--ink-muted'), faint: ch('--ink-faint') },
        primary: { DEFAULT: ch('--primary'), hover: ch('--primary-hover'), fg: ch('--on-primary') },
        accent: { DEFAULT: ch('--accent'), ink: ch('--accent-ink'), fg: ch('--on-accent') },
        success: { bg: 'var(--success-bg)', fg: 'var(--success-fg)', line: 'var(--success-line)' },
        warn: { bg: 'var(--warn-bg)', fg: 'var(--warn-fg)', line: 'var(--warn-line)' },
        danger: { bg: 'var(--danger-bg)', fg: 'var(--danger-fg)', line: 'var(--danger-line)' },
      },
      fontFamily: { sans: ['var(--font-jakarta)', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'] },
      boxShadow: { soft: '0 1px 2px rgb(var(--shadow) / 0.05), 0 2px 8px rgb(var(--shadow) / 0.04)' },
    },
  },
  plugins: [],
};
export default config;
