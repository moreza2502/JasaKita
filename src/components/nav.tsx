'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ClipboardList, House, Package, Search, UserRound, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { list } from '@/lib/db';
import type { Order } from '@/lib/types';

export interface NavTab { href: string; label: string; icon: LucideIcon; badge?: 'orders' }
export const NAV_TABS: NavTab[] = [
  { href: '/', label: 'Beranda', icon: House },
  { href: '/cari', label: 'Cari Jasa', icon: Search },
  { href: '/permintaan', label: 'Permintaan', icon: ClipboardList },
  { href: '/pesanan', label: 'Pesanan', icon: Package, badge: 'orders' },
  { href: '/profil', label: 'Profil', icon: UserRound },
];
export const isActive = (path: string, href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'));

// Jumlah pesanan yang butuh perhatian: kesepakatan menunggu persetujuan/aksimu, atau klaim garansi aktif.
export function needsAction(o: Order, uid: string) {
  if (o.status === 'CLAIM') return true;
  if (o.status !== 'AGREEMENT') return false;
  if (o.buyer_id === uid) return !o.buyer_ok;
  if (o.provider_id === uid) return !o.provider_ok || o.buyer_ok; // setujui, atau mulai kerjakan
  return false;
}
export function usePendingOrders() {
  const { user } = useAuth();
  const path = usePathname();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!user) { setN(0); return; }
    let alive = true;
    Promise.all([list('orders', { buyer_id: user.id }), list('orders', { provider_id: user.id })])
      .then(([b, p]) => { if (alive) setN([...b, ...p].filter((o) => needsAction(o, user.id)).length); })
      .catch(() => {});
    return () => { alive = false; };
  }, [user, path]);
  return n;
}
export function CountBadge({ n, className = '' }: { n: number; className?: string }) {
  if (!n) return null;
  return <span className={`grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-accent-fg ring-2 ring-bg ${className}`} aria-label={`${n} perlu tindakan`}>{n > 9 ? '9+' : n}</span>;
}
