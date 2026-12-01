'use client';
import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { THEME_COLOR, THEME_KEY } from '@/lib/theme';

const EVT = 'jasakita-theme-change';
function apply(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark);
  try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch {}
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? THEME_COLOR.dark : THEME_COLOR.light));
  window.dispatchEvent(new CustomEvent(EVT, { detail: dark }));
}
function useDark() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.classList.contains('dark'));
    const h = (e: Event) => setDark((e as CustomEvent<boolean>).detail);
    window.addEventListener(EVT, h);
    return () => window.removeEventListener(EVT, h);
  }, []);
  return dark;
}

// Tombol ikon ringkas untuk Header
export default function ThemeToggle({ className = '' }: { className?: string }) {
  const dark = useDark();
  return (
    <button type="button" onClick={() => apply(!dark)} aria-label={dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'} title={dark ? 'Mode terang' : 'Mode gelap'}
      className={`grid h-10 w-10 place-items-center rounded-full border border-line bg-card text-ink-muted transition hover:bg-muted hover:text-ink ${className}`}>
      {dark ? <Sun size={18} strokeWidth={1.75} /> : <Moon size={18} strokeWidth={1.75} />}
    </button>
  );
}

// Pilihan tampilan untuk halaman Profil
export function ThemeSegmented() {
  const dark = useDark();
  const opt = (d: boolean, label: string, Icon: typeof Sun) => (
    <button type="button" onClick={() => apply(d)} aria-pressed={dark === d}
      className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${dark === d ? 'bg-card text-primary shadow-soft' : 'text-ink-muted hover:text-ink'}`}>
      <Icon size={16} strokeWidth={1.75} />{label}
    </button>
  );
  return <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-muted p-1">{opt(false, 'Terang Teduh', Sun)}{opt(true, 'Gelap Teduh', Moon)}</div>;
}
