'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { CircleAlert, House, RotateCcw } from 'lucide-react';

// Error boundary tingkat rute: menangkap error render/data tak terduga tanpa membuat seluruh aplikasi blank
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-danger-bg text-danger-fg"><CircleAlert size={28} strokeWidth={1.75} /></span>
      <h1 className="mt-4 text-xl font-extrabold tracking-tight">Ada yang tidak beres</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">Halaman ini gagal ditampilkan. Coba muat ulang; jika masih gagal, periksa koneksi internetmu.</p>
      {error?.message && <p className="mt-3 max-w-full break-words rounded-lg bg-muted px-3 py-2 text-xs text-ink-faint">{error.message}</p>}
      <div className="mt-6 flex w-full gap-2">
        <button type="button" className="btn-primary flex-1" onClick={reset}><RotateCcw size={16} strokeWidth={1.75} />Coba Lagi</button>
        <Link href="/" className="btn-ghost flex-1"><House size={16} strokeWidth={1.75} />Beranda</Link>
      </div>
    </div>
  );
}
