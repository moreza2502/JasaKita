'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FlaskConical, LogIn, Plus, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { isDemo } from '@/lib/supabase';
import { completeness } from '@/lib/trust';
import ThemeToggle from './ThemeToggle';
import { Avatar } from './Badges';
import { CountBadge, NAV_TABS, isActive, usePendingOrders } from './nav';

export default function Header() {
  const { user, profile, contactEmail, loading } = useAuth();
  const path = usePathname() || '/';
  const pending = usePendingOrders();
  const c = profile ? completeness(profile, contactEmail) : null;
  const todo = c ? c.missing.length : 0;
  // CTA kontekstual: di area Permintaan → pasang permintaan, selain itu → tawarkan jasa
  const onReq = path.startsWith('/permintaan');
  const cta = onReq ? { href: '/permintaan/baru', label: 'Pasang Permintaan' } : { href: '/jasa/baru', label: 'Tawarkan Jasa' };
  const showCta = path !== cta.href && !path.startsWith('/masuk');

  return (
    <>
      {isDemo && (
        <div className="flex items-center justify-center gap-1.5 border-b border-warn-line bg-warn-bg px-3 py-1 text-center text-[11px] text-warn-fg">
          <FlaskConical size={12} strokeWidth={1.75} className="shrink-0" />Mode DEMO: data contoh & AI simulasi (isi .env.local untuk mode live)
        </div>
      )}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4 md:px-6">
          <Link href="/" className="shrink-0 text-xl font-extrabold tracking-tight">Jasa<span className="hl text-primary">Kita</span></Link>

          <nav aria-label="Navigasi utama" className="ml-4 hidden items-center gap-0.5 md:flex lg:ml-8">
            {NAV_TABS.map((t) => {
              const active = isActive(path, t.href); const Icon = t.icon;
              return (
                <Link key={t.href} href={t.href} aria-current={active ? 'page' : undefined}
                  className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm transition ${active ? 'bg-primary/10 font-semibold text-primary' : 'text-ink-muted hover:bg-muted hover:text-ink'}`}>
                  <Icon size={17} strokeWidth={active ? 2.25 : 1.75} className="hidden lg:block" />{t.label}
                  {t.badge === 'orders' && <CountBadge n={pending} />}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {profile?.is_admin && (
              <Link href="/admin" className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${path.startsWith('/admin') ? 'border-accent bg-accent text-accent-fg' : 'border-accent/40 bg-accent/10 text-accent-ink hover:bg-accent/20'}`}>
                <ShieldCheck size={14} strokeWidth={1.75} />Admin
              </Link>
            )}
            {showCta && (
              <Link href={cta.href} aria-label={cta.label} className="btn-primary !h-10 !w-10 !p-0 sm:!w-auto sm:!px-3.5 sm:!py-2">
                <Plus size={18} strokeWidth={2} /><span className="hidden sm:inline">{cta.label}</span>
              </Link>
            )}
            <ThemeToggle />
            {!loading && !user && (
              <Link href="/masuk" className="btn-ghost !py-2 !pl-3 !pr-3.5"><LogIn size={16} strokeWidth={1.75} />Masuk</Link>
            )}
            {user && todo > 0 && (
              <Link href="/profil" title={`Profil ${c?.pct}%: ${todo} data wajib belum lengkap`} className="inline-flex h-10 items-center gap-1 rounded-full border border-warn-line bg-warn-bg px-2.5 text-xs font-semibold text-warn-fg">
                <TriangleAlert size={15} strokeWidth={1.75} /><span className="hidden lg:inline">Lengkapi profil</span><span className="lg:hidden">{todo}</span>
              </Link>
            )}
            {user && profile && (
              <Link href="/profil" aria-label="Profil" className="hidden rounded-full md:block"><Avatar p={profile} size={36} /></Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
