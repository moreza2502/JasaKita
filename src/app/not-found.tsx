import Link from 'next/link';
import { House, Search, SearchX } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary"><SearchX size={28} strokeWidth={1.75} /></span>
      <h1 className="mt-4 text-xl font-extrabold tracking-tight">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-muted">Data yang kamu cari mungkin sudah dihapus, dinonaktifkan, atau tautannya salah.</p>
      <div className="mt-6 flex w-full gap-2">
        <Link href="/cari" className="btn-primary flex-1"><Search size={16} strokeWidth={1.75} />Cari Jasa</Link>
        <Link href="/" className="btn-ghost flex-1"><House size={16} strokeWidth={1.75} />Beranda</Link>
      </div>
    </div>
  );
}
