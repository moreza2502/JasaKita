'use client';
import { useEffect, useState } from 'react';
import { Check, ShieldAlert } from 'lucide-react';
import type { OrderStatus } from '@/lib/types';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  AGREEMENT: 'Kesepakatan Dibuat', IN_PROGRESS: 'Sedang Dikerjakan', DONE_WARRANTY: 'Selesai - Masa Garansi Aktif', CLAIM: 'Klaim Garansi', CLOSED: 'Pesanan Ditutup',
};
export const STATUS_BADGE: Record<OrderStatus, string> = {
  AGREEMENT: 'badge-warn', IN_PROGRESS: 'badge border-primary/30 bg-primary/10 text-primary', DONE_WARRANTY: 'badge-success', CLAIM: 'badge-danger', CLOSED: 'badge-neutral',
};

// Jalur normal (4 langkah). Klaim Garansi adalah CABANG dari langkah ke-3, bukan langkah tersendiri.
const MAIN: { s: OrderStatus; label: string }[] = [
  { s: 'AGREEMENT', label: 'Kesepakatan Dibuat' },
  { s: 'IN_PROGRESS', label: 'Sedang Dikerjakan' },
  { s: 'DONE_WARRANTY', label: 'Selesai & Masa Garansi' },
  { s: 'CLOSED', label: 'Pesanan Ditutup' },
];

export function Stepper({ status }: { status: OrderStatus }) {
  const claim = status === 'CLAIM';
  const idx = claim ? 2 : MAIN.findIndex((m) => m.s === status);
  const closed = status === 'CLOSED';
  return (
    <ol className="relative">
      {MAIN.map((m, i) => {
        const done = i < idx || (closed && i === idx);
        const current = i === idx && !closed;
        return (
          <li key={m.s} className="relative flex gap-3 pb-5 last:pb-0">
            {i < MAIN.length - 1 && <span aria-hidden className={`absolute left-[13px] top-7 h-[calc(100%-24px)] w-0.5 rounded-full ${i < idx ? 'bg-primary/60' : 'bg-line'}`} />}
            <span className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-semibold ${
              done ? 'border-primary bg-primary text-primary-fg' : current ? (claim ? 'border-warn-line bg-warn-bg text-warn-fg' : 'border-primary bg-primary/10 text-primary ring-4 ring-primary/10') : 'border-line bg-card text-ink-faint'}`}>
              {done ? <Check size={15} strokeWidth={2.25} /> : i + 1}
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className={`text-sm ${current ? 'font-semibold text-ink' : done ? 'text-ink' : 'text-ink-faint'}`}>{m.label}</p>
              {current && !claim && <p className="text-xs text-primary">Tahap saat ini</p>}
              {current && claim && (
                <div className="alert-warn mt-2 flex items-start gap-2 !p-2.5 text-xs">
                  <ShieldAlert size={16} strokeWidth={1.75} className="mt-px shrink-0" />
                  <span><b className="font-semibold">Klaim Garansi sedang diproses.</b> Penyedia menangani klaim, lalu pesanan kembali ke masa garansi.</span>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
export function Countdown({ until }: { until: string }) {
  // `now` baru diisi setelah mount: Date.now() saat render awal membuat HTML server ≠ client (hydration mismatch)
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (now === null) return <span className="inline-block h-7 w-44 animate-pulse rounded-md bg-muted align-middle" aria-hidden />;
  const ms = new Date(until).getTime() - now;
  if (ms <= 0) return <span className="text-ink-muted">Masa garansi telah berakhir</span>;
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4), s = Math.floor((ms % 6e4) / 1e3);
  const z = (n: number) => String(n).padStart(2, '0');
  return <span className="text-lg font-bold tabular-nums text-primary">{d} hari {z(h)}:{z(m)}:{z(s)}</span>;
}
