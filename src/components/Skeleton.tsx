'use client';
import { CircleAlert, Loader2, RotateCcw } from 'lucide-react';

export function Sk({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`block animate-pulse rounded-md bg-muted ${className}`} />;
}
/** Kerangka kartu saat data dimuat (menggantikan teks "Memuat…") */
export function SkeletonCard({ variant = 'service' }: { variant?: 'service' | 'provider' | 'row' }) {
  if (variant === 'row') return <div className="card flex items-center gap-3 !p-3"><Sk className="h-10 w-10 !rounded-full" /><div className="flex-1 space-y-2"><Sk className="h-3.5 w-2/3" /><Sk className="h-3 w-1/3" /></div></div>;
  return (
    <div className="card space-y-3" aria-hidden>
      {variant === 'provider' && <div className="flex items-center gap-3"><Sk className="h-12 w-12 !rounded-full" /><div className="flex-1 space-y-2"><Sk className="h-4 w-1/2" /><Sk className="h-3 w-1/3" /></div></div>}
      <div className="flex gap-1.5"><Sk className="h-5 w-20 !rounded-full" /><Sk className="h-5 w-24 !rounded-full" /></div>
      <Sk className="h-4 w-4/5" />
      <Sk className="h-3.5 w-2/5" />
      {variant === 'provider' ? <div className="grid grid-cols-3 gap-2"><Sk className="h-14" /><Sk className="h-14" /><Sk className="h-14" /></div> : <Sk className="h-3.5 w-1/3" />}
      <Sk className="h-9 w-full !rounded-xl" />
    </div>
  );
}
export function SkeletonGrid({ n = 6, variant = 'service', className = 'grid gap-3 md:grid-cols-2 lg:grid-cols-3' }: { n?: number; variant?: 'service' | 'provider' | 'row'; className?: string }) {
  return <div className={className} role="status" aria-label="Memuat">{Array.from({ length: n }, (_, i) => <SkeletonCard key={i} variant={variant} />)}</div>;
}
/** Kerangka halaman detail */
export function SkeletonDetail() {
  return (
    <div className="mx-auto max-w-2xl space-y-4 pt-6" role="status" aria-label="Memuat">
      <Sk className="h-8 w-28 !rounded-full" />
      <div className="space-y-2"><Sk className="h-4 w-24" /><Sk className="h-7 w-4/5" /></div>
      <div className="card space-y-3"><Sk className="h-4 w-1/2" /><Sk className="h-4 w-2/3" /><Sk className="h-4 w-1/3" /></div>
      <div className="card space-y-3"><Sk className="h-4 w-1/3" /><Sk className="h-16 w-full" /></div>
    </div>
  );
}
/** Pesan kesalahan dengan tombol Coba Lagi */
export function ErrorState({ message, onRetry, className = '' }: { message: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={`card flex flex-col items-center gap-2 py-8 text-center ${className}`}>
      <span className="grid h-11 w-11 place-items-center rounded-full bg-danger-bg text-danger-fg"><CircleAlert size={22} strokeWidth={1.75} /></span>
      <p className="font-semibold">Data gagal dimuat</p>
      <p className="max-w-sm break-words text-sm text-ink-muted">{message}</p>
      {onRetry && <button type="button" className="btn-ghost mt-2 !py-2" onClick={onRetry}><RotateCcw size={15} strokeWidth={1.75} />Coba Lagi</button>}
    </div>
  );
}
export function LoadMore({ hasMore, loading, onClick }: { hasMore: boolean; loading: boolean; onClick: () => void }) {
  if (!hasMore) return null;
  return (
    <div className="mt-4 flex justify-center">
      <button type="button" className="btn-ghost min-w-[200px]" disabled={loading} onClick={onClick}>
        {loading ? <><Loader2 size={16} strokeWidth={1.75} className="animate-spin" />Memuat…</> : 'Muat lebih banyak'}
      </button>
    </div>
  );
}
