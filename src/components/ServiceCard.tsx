import Link from 'next/link';
import { MapPin, ShieldCheck } from 'lucide-react';
import type { Profile, Service } from '@/lib/types';
import { MODE_SHORT, PM_LABEL, PM_UNIT, rp, tiers, warrantyLabel } from '@/lib/format';
import { Avatar, NewBadge, Stars } from './Badges';

export default function ServiceCard({ s, p }: { s: Service; p?: Profile }) {
  return (
    <Link href={`/cari/${s.id}`} className="card flex h-full flex-col transition hover:border-primary/50 hover:shadow-md">
      <div className="flex flex-wrap gap-1.5 text-[11px]">
        <span className="chip">{s.items?.[0] || s.category}{(s.items?.length || 0) > 1 ? ` +${s.items.length - 1}` : ''}</span>
        <span className="chip">{s.mode !== 'REMOTE' && s.city && <MapPin size={12} strokeWidth={1.75} />}{MODE_SHORT[s.mode]}{s.mode !== 'REMOTE' && s.city ? ` · ${s.city}` : ''}</span>
        <span className="chip"><ShieldCheck size={12} strokeWidth={1.75} />{warrantyLabel(s.warranty_days)}</span>
      </div>
      <h3 className="mt-2.5 font-bold leading-snug">{s.title}</h3>
      <div className="mt-2 space-y-0.5">
        {tiers(s).map((t) => <p key={t.pm} className="text-sm"><span className="font-semibold text-accent-ink">{rp(t.price)}</span> <span className="text-ink-muted">/ {PM_UNIT[t.pm]}</span> <span className="text-[11px] text-ink-faint">({PM_LABEL[t.pm]})</span></p>)}
      </div>
      {p && (
        <div className="mt-auto pt-3">
          <div className="flex items-center gap-2 border-t border-line pt-3">
            <Avatar p={p} size={28} />
            <span className="truncate text-sm font-medium">{p.full_name}</span><NewBadge p={p} /><span className="ml-auto shrink-0"><Stars p={p} /></span>
          </div>
        </div>
      )}
    </Link>
  );
}
