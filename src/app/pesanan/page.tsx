'use client';
import { useState } from 'react';
import Link from 'next/link';
import { BellDot, Package } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { myOrders, profilesByIds } from '@/lib/db';
import { useLoad } from '@/lib/hooks';
import { rp } from '@/lib/format';
import { RequireAuth } from '@/components/Gate';
import { STATUS_BADGE, STATUS_LABEL } from '@/components/OrderStatus';
import { needsAction } from '@/components/nav';
import { ErrorState, SkeletonGrid } from '@/components/Skeleton';

type Tab = 'buyer' | 'provider';

export default function Pesanan() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('buyer');
  // Pesanan sebagai pembeli DAN penyedia dimuat sekali; pindah tab hanya mengganti tampilan (instan, tanpa fetch ulang)
  const { data, loading, error, reload } = useLoad(async () => {
    const o = await myOrders(user!.id);
    const pm = await profilesByIds([...o.buyer.map((x) => x.provider_id), ...o.provider.map((x) => x.buyer_id)]);
    return { ...o, pm };
  }, [user?.id], !!user);
  const rows = data ? data[tab] : [];
  const count = (t: Tab) => (data ? data[t].filter((o) => needsAction(o, user!.id)).length : 0);

  return (
    <RequireAuth>
      <div className="pt-6">
        <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Pesanan</h1>
        <div role="tablist" aria-label="Peran" className="mt-4 grid grid-cols-2 rounded-xl border border-line bg-muted p-1 text-sm md:max-w-md">
          {(['buyer', 'provider'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 font-semibold transition ${tab === t ? 'bg-card text-primary shadow-soft' : 'text-ink-muted hover:text-ink'}`}>
              {t === 'buyer' ? 'Sebagai Pembeli' : 'Sebagai Penyedia'}
              {data && <span className="text-xs font-medium text-ink-faint">({data[t].length})</span>}
              {count(t) > 0 && <span className="h-2 w-2 rounded-full bg-accent" aria-label={`${count(t)} perlu tindakan`} />}
            </button>
          ))}
        </div>
        {error ? <ErrorState message={error} onRetry={reload} className="mt-4" />
          : loading || !data ? <SkeletonGrid n={4} variant="row" className="mt-4 grid gap-3 md:grid-cols-2" />
          : (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {rows.map((o) => (
                <Link key={o.id} href={`/pesanan/${o.id}`} className="card block transition hover:border-primary/50 hover:shadow-md">
                  <div className="flex flex-wrap items-center gap-2"><span className={STATUS_BADGE[o.status]}>{STATUS_LABEL[o.status]}</span>{needsAction(o, user!.id) && <span className="badge border-accent/40 bg-accent/10 text-accent-ink"><BellDot size={12} strokeWidth={2} />Perlu tindakanmu</span>}</div>
                  <h3 className="mt-2 font-bold">{o.title}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{rp(o.agreed_price)} · dengan {data.pm[tab === 'buyer' ? o.provider_id : o.buyer_id]?.full_name || '—'}</p>
                </Link>
              ))}
              {!rows.length && <div className="card flex flex-col items-center gap-2 py-8 text-center text-sm text-ink-muted md:col-span-2"><Package size={28} strokeWidth={1.5} className="text-ink-faint" /><p>Belum ada pesanan. Mulai dari <Link href="/cari" className="link">Cari Jasa</Link> atau terima penawaran di <Link href="/permintaan" className="link">Permintaan</Link>.</p></div>}
            </div>
          )}
      </div>
    </RequireAuth>
  );
}
