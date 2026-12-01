'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ClipboardList, MapPin, Plus } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { profilesByIds, queryRequests, type ProfileMap } from '@/lib/db';
import { GROUPS } from '@/lib/constants';
import { usePaged } from '@/lib/hooks';
import { MODE_SHORT, PM_LABEL, rp, dateID } from '@/lib/format';
import { ErrorState, LoadMore, SkeletonGrid } from '@/components/Skeleton';

type Tab = 'open' | 'mine';

export default function Permintaan() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('open'); const [cat, setCat] = useState('');
  const [pm, setPm] = useState<ProfileMap>({});
  const mine = tab === 'mine';
  // Filter status/kategori/pemilik dijalankan di database, 12 item per halaman
  const list = usePaged(async (page) => {
    const r = await queryRequests(mine ? { buyerId: user!.id, category: cat || undefined } : { status: 'OPEN', category: cat || undefined }, page);
    const m = await profilesByIds(r.rows.map((x) => x.buyer_id)); setPm((x) => ({ ...x, ...m }));
    return r;
  }, [tab, cat, user?.id], !mine || !!user);

  return (
    <div className="pt-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Papan Permintaan Jasa</h1>
          <p className="mt-1 text-sm text-ink-muted">Pembeli menulis kebutuhan, penyedia mengirim penawaran.</p>
        </div>
        <Link href="/permintaan/baru" className="btn-primary w-full md:w-auto"><Plus size={16} strokeWidth={2} />Pasang Permintaan</Link>
      </div>

      <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center">
        <div role="tablist" aria-label="Jenis daftar" className="grid grid-cols-2 rounded-xl border border-line bg-muted p-1 text-sm md:w-80">
          {([['open', 'Terbuka'], ['mine', 'Permintaan Saya']] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-lg py-2 font-semibold transition ${tab === k ? 'bg-card text-primary shadow-soft' : 'text-ink-muted hover:text-ink'}`}>{l}</button>
          ))}
        </div>
        <select className="input md:max-w-sm" aria-label="Filter kategori" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Semua kategori</option>{GROUPS.map((g) => <optgroup key={g.id} label={g.name}>{g.cats.map((c) => <option key={c.name}>{c.name}</option>)}</optgroup>)}</select>
      </div>

      {mine && !user ? (
        <div className="card mx-auto mt-6 max-w-md text-center">
          <p className="font-semibold">Masuk untuk melihat permintaanmu</p>
          <Link href={`/masuk?next=${encodeURIComponent('/permintaan')}`} className="btn-primary mt-4">Masuk / Daftar</Link>
        </div>
      ) : list.error && !list.rows.length ? <ErrorState message={list.error} onRetry={list.reload} className="mt-4" />
        : list.loading ? <SkeletonGrid n={6} className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3" />
        : (
          <>
            <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {list.rows.map((r) => (
                <Link key={r.id} href={`/permintaan/${r.id}`} className="card flex flex-col transition hover:border-primary/50 hover:shadow-md">
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <span className="chip">{r.item || r.category}</span>
                    <span className="chip">{r.mode !== 'REMOTE' && r.city && <MapPin size={12} strokeWidth={1.75} />}{MODE_SHORT[r.mode]}{r.mode !== 'REMOTE' && r.city ? ` · ${r.city}` : ''}</span>
                    {mine && <span className={r.status === 'OPEN' ? 'badge-success' : 'badge-neutral'}>{r.status === 'OPEN' ? 'Terbuka' : 'Ditutup'}</span>}
                  </div>
                  <h3 className="mt-2 font-bold leading-snug">{r.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{r.description}</p>
                  <p className="mt-auto pt-3 text-sm">Budget <b className="text-accent-ink">{rp(r.budget)}</b> <span className="text-ink-faint">· {PM_LABEL[r.pricing_model]}</span></p>
                  <p className="mt-1 text-[11px] text-ink-faint">{mine ? 'Kamu' : pm[r.buyer_id]?.full_name} · {dateID(r.created_at)}</p>
                </Link>
              ))}
              {!list.rows.length && (
                <div className="card flex flex-col items-center gap-2 py-8 text-center text-sm text-ink-muted md:col-span-2 lg:col-span-3">
                  <ClipboardList size={28} strokeWidth={1.5} className="text-ink-faint" />
                  {mine ? <>Kamu belum memasang permintaan{cat ? ' di kategori ini' : ''}. <Link href="/permintaan/baru" className="link">Pasang sekarang</Link></> : 'Belum ada permintaan terbuka di kategori ini.'}
                </div>
              )}
            </div>
            {list.error && <p className="alert-danger mt-3">{list.error}</p>}
            <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />
          </>
        )}
    </div>
  );
}
