'use client';
import Link from 'next/link';
import { ArrowRight, BadgePercent, ChevronRight, FileSignature, Plus, ShieldCheck, Sparkles } from 'lucide-react';
import { profilesByIds, queryServices } from '@/lib/db';
import { useLoad } from '@/lib/hooks';
import { APP_VERSION } from '@/lib/constants';
import ServiceCard from '@/components/ServiceCard';
import { ErrorState, SkeletonGrid } from '@/components/Skeleton';
import { TileBody, hasActiveCats, tileCls, useTree } from '@/components/CategoryPicker';

export default function Home() {
  const tree = useTree();
  // Bidang "Kategori Tambahan (Usulan)" disembunyikan sampai Admin menyetujui minimal satu kategori di dalamnya
  const groups = tree.filter(hasActiveCats);
  // Hanya 6 jasa terbaru + profil penyedianya (bukan seluruh tabel)
  const latest = useLoad(async () => {
    const { rows } = await queryServices({}, 0, 6);
    const pm = await profilesByIds(rows.map((s) => s.provider_id));
    return { rows: rows.filter((s) => pm[s.provider_id]?.status !== 'SUSPENDED'), pm };
  }, []);
  return (
    <>
      <section className="grid gap-6 pb-6 pt-8 md:grid-cols-[1.4fr_1fr] md:items-center md:gap-10 md:pt-12">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"><BadgePercent size={14} strokeWidth={1.75} />Marketplace jasa tanpa komisi</span>
          <h1 className="mt-4 text-[2.2rem] font-extrabold leading-[1.15] tracking-tight md:text-5xl md:leading-[1.1]">
            Butuh <span className="hl">jasa?</span> Punya <span className="hl">keahlian?</span> Ketemu di sini.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-muted">
            Dari tukang bangunan, teknisi AC, akuntan, ahli IT, sampai freelancer marketing. Cari yang dekat rumah atau kerja online dari seluruh Indonesia.
          </p>
          <div className="mt-6 flex max-w-md gap-3">
            <Link href="/cari" className="btn-primary flex-1">Cari Jasa<ArrowRight size={16} strokeWidth={2} /></Link>
            <Link href="/jasa/baru" className="btn-ghost flex-1"><Plus size={16} strokeWidth={2} />Tawarkan Jasa</Link>
          </div>
        </div>
        <Link href="/cari?ai=1" className="card group flex items-center gap-4 !p-5 transition hover:border-primary/50">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent/15 text-accent-ink"><Sparkles size={24} strokeWidth={1.75} /></span>
          <span className="min-w-0 flex-1"><b className="block text-[15px]">Cari Jasa dengan AI</b><span className="mt-0.5 block text-xs leading-relaxed text-ink-muted">Ceritakan masalahmu, AI carikan jasa, model harga, dan garansi yang pas.</span></span>
          <ChevronRight size={20} strokeWidth={1.75} className="shrink-0 text-ink-faint transition group-hover:translate-x-0.5 group-hover:text-primary" />
        </Link>
      </section>

      <div className="mb-3 mt-6 flex items-end justify-between"><h2 className="text-lg font-bold">Mau cari jasa apa?</h2><Link href="/cari" className="link text-sm">Semua kategori</Link></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {groups.map((g) => (
          <Link key={g.id} href={`/cari?g=${g.id}`} className={tileCls}><TileBody icon={g.icon} label={g.name} sub={`${g.cats.filter((c) => !c.extra).length} kategori`} /></Link>
        ))}
      </div>

      <div className="mb-3 mt-10 flex items-end justify-between"><h2 className="text-lg font-bold">Jasa terbaru</h2><Link href="/cari" className="link text-sm">Lihat semua</Link></div>
      {latest.error ? <ErrorState message={latest.error} onRetry={latest.reload} />
        : latest.loading || !latest.data ? <SkeletonGrid n={3} />
        : <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{latest.data.rows.map((s) => <ServiceCard key={s.id} s={s} p={latest.data!.pm[s.provider_id]} />)}</div>}

      <section className="mt-10 grid gap-3 md:grid-cols-3">
        {[
          { icon: BadgePercent, t: 'Bayar langsung, 0% komisi', d: 'Pembayaran terjadi langsung antara pembeli dan penyedia, tanpa potongan.' },
          { icon: FileSignature, t: 'Kesepakatan Kerja Digital', d: 'Harga, lingkup kerja, dan garansi dicatat sehingga kedua pihak punya pegangan.' },
          { icon: ShieldCheck, t: 'Profil terverifikasi & Trust Score', d: 'Profil penyedia minimal 80% lengkap; akun mencurigakan ditangguhkan setelah 3 laporan valid.' },
        ].map(({ icon: I, t, d }) => (
          <div key={t} className="card">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><I size={20} strokeWidth={1.75} /></span>
            <h3 className="mt-3 font-bold">{t}</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-muted">{d}</p>
          </div>
        ))}
      </section>
      <p className="mt-8 text-center text-[11px] text-ink-faint">JasaKita v{APP_VERSION}</p>
    </>
  );
}
