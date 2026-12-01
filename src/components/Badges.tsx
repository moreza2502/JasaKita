import { ShieldCheck, Star, TriangleAlert, UserRound } from 'lucide-react';
import type { Profile } from '@/lib/types';
import { avgRating, isNew, trustScore } from '@/lib/trust';

export function NewBadge({ p }: { p: Profile }) {
  return isNew(p) ? <span className="badge-warn"><TriangleAlert size={12} strokeWidth={2} />Akun Baru</span> : null;
}
export function TrustBadge({ p }: { p: Profile }) {
  const s = trustScore(p);
  const c = s >= 70 ? 'badge-success' : s >= 40 ? 'badge-warn' : 'badge-danger';
  return <span className={c}><ShieldCheck size={12} strokeWidth={2} />Trust {s}/100</span>;
}
export function Stars({ p }: { p: Profile }) {
  const r = avgRating(p);
  return (
    <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
      {r ? <><Star size={13} strokeWidth={1.75} className="fill-accent text-accent" /><b className="font-semibold text-ink">{r.toFixed(1)}</b> ({p.rating_count})</> : 'Belum ada ulasan'}
    </span>
  );
}
export function Avatar({ p, size = 40 }: { p?: Profile; size?: number }) {
  return p?.avatar_url
    ? <img src={p.avatar_url} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover ring-1 ring-line" />
    : <span style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-full border border-line bg-muted text-ink-faint"><UserRound size={Math.round(size * 0.5)} strokeWidth={1.75} /></span>;
}
