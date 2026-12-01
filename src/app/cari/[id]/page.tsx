'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { Globe, MapPin, MessageCircle, FileSignature, Pencil, ShieldCheck } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { notFound, useParams, useSearchParams } from 'next/navigation';
import { useLoad } from '@/lib/hooks';
import { ErrorState, SkeletonDetail } from '@/components/Skeleton';
import { useAuth } from '@/lib/auth';
import { get, getContactForInteraction } from '@/lib/db';
import { MODE_LABEL, PM_LABEL, PM_UNIT, rp, tiers, warrantyLabel, waLink } from '@/lib/format';
import { ageDays, completeness } from '@/lib/trust';
import { Avatar, NewBadge, Stars, TrustBadge } from '@/components/Badges';
import ReportButton from '@/components/ReportButton';

export default function DetailPage() {
  return <Suspense fallback={<SkeletonDetail />}><Detail /></Suspense>;
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const pmQ = useSearchParams().get('pm') || '';
  const { data, loading, error, reload } = useLoad(async () => {
    const sv = await get('services', id);
    return { s: sv, p: sv ? await get('profiles', sv.provider_id) : null };
  }, [id]);
  const s = data?.s || null; const p = data?.p || null;
  const [wa, setWa] = useState(''); const [pm, setPm] = useState('');
  useEffect(() => { if (s) setPm(pmQ && tiers(s).some((t) => t.pm === pmQ) ? pmQ : tiers(s)[0]?.pm || ''); }, [s, pmQ]);
  // Nomor WhatsApp hanya untuk pengguna login, lewat RPC yang memeriksa syarat interaksi di server
  // (tabel `contacts` tidak lagi bisa dibaca langsung oleh pengguna lain sejak update-v3).
  const [waState, setWaState] = useState<'idle' | 'loading' | 'none'>('idle');
  useEffect(() => {
    if (!user || !s) return;
    setWaState('loading');
    getContactForInteraction(s.provider_id, user.id).then((n) => { setWa(n || ''); setWaState(n ? 'idle' : 'none'); }).catch(() => setWaState('none'));
  }, [user, s]);

  if (error) return <div className="mx-auto max-w-2xl"><PageHeader back="/cari" crumbs={[{ label: 'Cari Jasa', href: '/cari' }]} /><ErrorState message={error} onRetry={reload} className="mt-6" /></div>;
  if (loading || !data) return <SkeletonDetail />;
  if (!s || !p) notFound();
  const mine = user?.id === p.id;
  const msg = `Halo ${p.full_name}, saya tertarik dengan jasa "${s.title}" di JasaKita.\nModel harga: ${PM_LABEL[pm] || '-'}${pm ? ` (${rp(tiers(s).find((t) => t.pm === pm)?.price)} / ${PM_UNIT[pm]})` : ''}\nGaransi: ${warrantyLabel(s.warranty_days)}\nMohon info ketersediaan dan detailnya.`;

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader back="/cari" crumbs={[{ label: 'Cari Jasa', href: '/cari' }, { label: (s.categories?.length ? s.categories[0] : s.category) || 'Detail' }]} />
      {p.status === 'SUSPENDED' && <div className="alert-danger mt-4">Akun penyedia ini ditangguhkan.</div>}
      {!s.is_active && <div className="alert-warn mt-4">Listing ini sedang nonaktif.</div>}
      <div className="mt-4 flex flex-wrap gap-2 text-[11px]">{(s.categories?.length ? s.categories : [s.category]).map((c) => <span key={c} className="chip !border-primary/30 !bg-primary/10 !text-primary">{c}</span>)}{(s.items?.length ? s.items : [s.subcategory]).map((i) => <span key={i} className="chip">{i}</span>)}</div>
      <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight md:text-3xl">{s.title}</h1>

      <div className="card mt-4 space-y-2">
        {tiers(s).map((t) => (
          <label key={t.pm} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line p-3 transition hover:border-primary/40 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
            <input type="radio" name="pm" checked={pm === t.pm} onChange={() => setPm(t.pm)} className="accent-primary" />
            <span className="flex-1 text-sm">{PM_LABEL[t.pm]}</span><b className="text-accent-ink">{rp(t.price)}</b><span className="text-xs text-ink-faint">/ {PM_UNIT[t.pm]}</span>
          </label>
        ))}
      </div>

      <h2 className="mt-5 font-bold">Tentang jasa ini</h2>
      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink/90">{s.description}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">{s.tags?.map((t) => <span key={t} className="chip">#{t}</span>)}</div>

      <div className="card mt-5">
        <p className="flex items-center gap-2 font-semibold"><ShieldCheck size={18} strokeWidth={1.75} className="text-primary" />{warrantyLabel(s.warranty_days)}</p>
        <p className="mt-1 text-sm text-ink-muted">{s.warranty_desc}</p>
      </div>
      <div className="card mt-3 text-sm">
        <p className="font-semibold">{MODE_LABEL[s.mode]}</p>
        {s.mode !== 'REMOTE' && <p className="mt-1 flex items-center gap-1.5 text-ink-muted"><MapPin size={15} strokeWidth={1.75} className="shrink-0" />{s.district}, {s.city}, {s.province}</p>}
        {s.mode !== 'ONSITE' && <p className="mt-1 flex items-center gap-1.5 text-ink-muted"><Globe size={15} strokeWidth={1.75} className="shrink-0" />Bisa dikerjakan online ke seluruh Indonesia</p>}
      </div>

      <div className="card mt-3">
        <div className="flex items-center gap-3"><Avatar p={p} size={48} />
          <div><p className="font-semibold">{p.full_name}</p><div className="mt-1 flex flex-wrap items-center gap-1.5"><NewBadge p={p} /><TrustBadge p={p} /></div></div></div>
        <p className="mt-3 text-sm text-ink-muted">{p.bio}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted"><Stars p={p} /><span>{p.completed_orders} pesanan selesai</span><span>Bergabung {ageDays(p)} hari lalu</span><span>Profil {completeness(p).pct}%</span></div>
        {p.social_url && <a href={p.social_url} target="_blank" rel="noopener noreferrer nofollow" className="link mt-2 block truncate text-xs">{p.social_url}</a>}
      </div>

      {!mine && s.is_active && p.status === 'ACTIVE' && (
        <div className="mt-5 space-y-2">
          {user ? (
            wa ? <a className="btn-primary w-full" href={waLink(wa, msg)} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} strokeWidth={1.75} />Hubungi via WhatsApp</a>
              : waState === 'loading' ? <p className="text-sm text-ink-muted">Memuat kontak…</p>
              : <p className="alert-warn">Penyedia belum mencantumkan nomor WhatsApp. Kamu tetap bisa membuat Kesepakatan Kerja Digital di bawah.</p>
          ) : (
            <Link href={`/masuk?next=${encodeURIComponent('/cari/' + s.id)}`} className="btn-primary w-full">Masuk untuk Hubungi via WhatsApp</Link>
          )}
          {user && <Link href={`/pesanan/baru?service=${s.id}&pm=${pm}`} className="btn-ghost w-full"><FileSignature size={17} strokeWidth={1.75} />Buat Kesepakatan Kerja Digital</Link>}
          <p className="text-center text-[11px] text-ink-faint">Nomor WhatsApp disembunyikan untuk pengunjung yang belum masuk. Tidak ada komisi; bayar langsung ke penyedia.</p>
        </div>
      )}
      {mine && <Link href={`/jasa/${s.id}/edit`} className="btn-ghost mt-5 w-full"><Pencil size={16} strokeWidth={1.75} />Ini jasamu · Edit Jasa</Link>}
      {!mine && <ReportButton targetId={p.id} />}
    </div>
  );
}
