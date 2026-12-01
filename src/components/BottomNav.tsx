'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CountBadge, NAV_TABS, isActive, usePendingOrders } from './nav';

// Navigasi bawah khusus mobile (di md: ke atas sudah ada navigasi di Header)
export default function BottomNav() {
  const path = usePathname() || '/';
  const pending = usePendingOrders();
  return (
    <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 backdrop-blur md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <ul className="mx-auto grid max-w-lg grid-cols-5 px-1">
        {NAV_TABS.map((t) => {
          const active = isActive(path, t.href);
          const Icon = t.icon;
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={active ? 'page' : undefined} className={`flex flex-col items-center gap-1 pb-2 pt-1.5 text-[11px] transition ${active ? 'font-semibold text-primary' : 'text-ink-muted hover:text-ink'}`}>
                <span className={`relative grid h-8 w-14 place-items-center rounded-full transition ${active ? 'bg-primary/10' : ''}`}>
                  <Icon size={21} strokeWidth={active ? 2.25 : 1.75} className={active ? 'fill-primary/15' : ''} />
                  {t.badge === 'orders' && <CountBadge n={pending} className="absolute -top-0.5 right-2" />}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
