import Link from 'next/link';
import { MapPin, ShieldCheck } from 'lucide-react';
import type { Profile, Service } from '@/lib/types';
import { MODE_SHORT, PM_UNIT, rp, tiers, warrantyLabel } from '@/lib/format';
import { Avatar, NewBadge, Stars, TrustBadge } from './Badges';

const OPTS = [['HOURLY', 'Per Jam'], ['DAILY', 'Per Hari'], ['PROJECT', 'Paket']] as const;

// Kartu penyedia: profil ringkas + pilihan harga (per jam / per hari / paket sampai selesai)
export default function ProviderCard({ s, p }: { s: Service; p?: Profile }) {
  const t = tiers(s);
  return (
    <div className="card flex h-full flex-col">
      {p && (
        <Link href={`/cari/${s.id}`} className="flex items-center gap-3">
          <Avatar p={p} size={52} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{p.full_name}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5"><NewBadge p={p} /><TrustBadge p={p} /></div>
            <p className="mt-1 flex flex-wrap items-center text-xs"><Stars p={p} /><span className="text-ink-faint">&nbsp;· {p.completed_orders} pesanan selesai</span></p>
          </div>
        </Link>
      )}
      {p?.bio && <p className="mt-2 line-clamp-2 text-xs text-ink-muted">{p.bio}</p>}
      <Link href={`/cari/${s.id}`} className="hover:text-primary"><h3 className="mt-3 font-semibold leading-snug">{s.title}</h3></Link>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
        <span className="chip">{MODE_SHORT[s.mode]}</span>
        {s.mode !== 'REMOTE' && s.city && <span className="chip"><MapPin size={12} strokeWidth={1.75} />{s.district ? `${s.district}, ` : ''}{s.city}</span>}
        <span className="chip"><ShieldCheck size={12} strokeWidth={1.75} />{warrantyLabel(s.warranty_days)}</span>
      </div>
      <div className="mt-auto pt-3">
        <div className="grid grid-cols-3 gap-2">
          {OPTS.map(([pm, label]) => {
            const v = t.find((x) => x.pm === pm)?.price;
            return v ? (
              <Link key={pm} href={`/cari/${s.id}?pm=${pm}`} className="rounded-xl border border-line bg-muted p-2 text-center transition hover:border-primary/60 hover:bg-primary/5">
                <p className="text-[10px] text-ink-muted">{label}</p>
                <p className="whitespace-nowrap text-[12px] font-bold text-accent-ink">{rp(v)}</p>
                <p className="text-[10px] text-ink-faint">{pm === 'PROJECT' ? 'sampai selesai' : `/ ${PM_UNIT[pm]}`}</p>
              </Link>
            ) : (
              <div key={pm} className="rounded-xl border border-dashed border-line p-2 text-center text-ink-faint opacity-70">
                <p className="text-[10px]">{label}</p><p className="text-[12px]">—</p><p className="text-[10px]">tidak tersedia</p>
              </div>
            );
          })}
        </div>
        <Link href={`/cari/${s.id}`} className="btn-primary mt-3 w-full">Lihat Profil & Pesan</Link>
      </div>
    </div>
  );
}
