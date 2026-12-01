'use client';
import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { FileQuestion } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { acceptBidAndCreateOrder, get, insert } from '@/lib/db';
import { useLoad } from '@/lib/hooks';
import CurrencyInput from '@/components/CurrencyInput';
import { ErrorState, SkeletonDetail } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';
import { PM_LABEL } from '@/lib/format';
import type { PricingModel, Profile } from '@/lib/types';
import { GateBanner, GateNotice, RequireAuth, useGate } from '@/components/Gate';
import { errMsg, friendlyError } from '@/lib/format';
import WarrantyPicker from '@/components/WarrantyPicker';
import PageHeader from '@/components/PageHeader';

export default function PesananBaruPage() {
  return <Suspense fallback={<SkeletonDetail />}><PesananBaru /></Suspense>;
}

interface FormState { title: string; price: string; pm: PricingModel; dp: string; terms: string; scope: string; provider_id: string; service_id: string; request_id: string; bid_id: string }
type TextKey = 'dp' | 'terms' | 'scope';

function PesananBaru() {
  const { user } = useAuth(); const { ok } = useGate(); const router = useRouter(); const toast = useToast();
  const sp = useSearchParams(); const sid = sp.get('service') || ''; const bid = sp.get('bid') || ''; const pm0 = sp.get('pm') || '';
  const [f, setF] = useState<FormState>({ title: '', price: '', pm: 'PROJECT', dp: '0', terms: '', scope: '', provider_id: '', service_id: '', request_id: '', bid_id: '' });
  const [wd, setWd] = useState(14); const [wdesc, setWdesc] = useState(''); const [prov, setProv] = useState<Profile | null>(null);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  // Sumber kesepakatan: dari halaman jasa (?service=) atau dari penawaran yang diterima (?bid=)
  const src = useLoad(async () => {
    if (sid) {
      const s = await get('services', sid); if (!s) return null;
      const pm: PricingModel = (['HOURLY', 'DAILY', 'PROJECT'] as const).find((x) => x === pm0) || (s.price_project ? 'PROJECT' : s.price_daily ? 'DAILY' : 'HOURLY');
      const price = pm === 'HOURLY' ? s.price_hourly : pm === 'DAILY' ? s.price_daily : s.price_project;
      return { f: { title: s.title, price: String(price || ''), pm, provider_id: s.provider_id, service_id: s.id }, wd: s.warranty_days, wdesc: s.warranty_desc, prov: await get('profiles', s.provider_id) };
    }
    if (bid) {
      const b = await get('bids', bid); if (!b) return null; const r = await get('requests', b.request_id); if (!r) return null;
      return { f: { title: r.title, price: String(b.price), pm: b.pricing_model, scope: r.description, provider_id: b.provider_id, request_id: r.id, bid_id: b.id }, wd: b.warranty_days, wdesc: b.warranty_desc, prov: await get('profiles', b.provider_id) };
    }
    return null;
  }, [sid, bid, pm0, user?.id], !!user);
  useEffect(() => {
    if (!src.data) return;
    setF((x) => ({ ...x, ...src.data!.f })); setWd(src.data.wd); setWdesc(src.data.wdesc); setProv(src.data.prov);
  }, [src.data]);

  async function submit() {
    setErr('');
    if (!ok) return setErr('Lengkapi data wajib profil dulu (foto, WhatsApp, domisili, email).');
    if (!Number(f.price)) return setErr('Isi harga yang disepakati.');
    if (!(Number(f.dp) >= 0 && Number(f.dp) <= 100)) return setErr('DP harus antara 0 sampai 100%.');
    if (f.scope.trim().length < 15) return setErr('Tulis ruang lingkup pekerjaan minimal 15 karakter.');
    if (f.terms.trim().length < 5) return setErr('Tulis ketentuan pembayaran (contoh: DP 30%, sisanya setelah selesai).');
    if (wdesc.trim().length < 10) return setErr('Cakupan garansi wajib diisi.');
    if (f.provider_id === user!.id) return setErr('Kamu tidak bisa memesan jasamu sendiri.');
    setBusy(true);
    try {
      let orderId: string;
      if (f.bid_id) {
        // Dari penawaran: SATU transaksi di database (pesanan + bid ACCEPTED + permintaan CLOSED).
        // Mencegah double-order dan data setengah tersimpan bila koneksi putus di tengah jalan.
        orderId = await acceptBidAndCreateOrder(user!.id, {
          bidId: f.bid_id, agreedPrice: Number(f.price), pricingModel: f.pm, dpPercent: Number(f.dp) || 0,
          paymentTerms: f.terms, scope: f.scope, warrantyDays: wd, warrantyDesc: wdesc,
        });
      } else {
        // Dari halaman jasa: status awal dipaksa bersih oleh trigger enforce_order_insert()
        const o = await insert('orders', { title: f.title, service_id: f.service_id || null, request_id: null, buyer_id: user!.id, provider_id: f.provider_id, pricing_model: f.pm, agreed_price: Number(f.price), dp_percent: Number(f.dp) || 0, payment_terms: f.terms.trim(), scope: f.scope.trim(), warranty_days: wd, warranty_desc: wdesc.trim() });
        orderId = o.id;
      }
      toast.success('Kesepakatan dibuat. Menunggu persetujuan penyedia.');
      router.push(`/pesanan/${orderId}`);
    } catch (e) { setErr(friendlyError(errMsg(e))); setBusy(false); }
  }
  const set = (k: TextKey) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <RequireAuth>
      <div className="mx-auto max-w-2xl">
        <PageHeader back={sid ? `/cari/${sid}` : '/pesanan'} title="Kesepakatan Kerja Digital" subtitle="Kunci harga, ketentuan bayar, lingkup kerja, dan garansi. Pembayaran dilakukan langsung ke penyedia (0% komisi)."
          crumbs={[{ label: 'Pesanan', href: '/pesanan' }, { label: 'Kesepakatan baru' }]} />
        <GateBanner />
        {src.error ? <ErrorState message={src.error} onRetry={src.reload} className="mt-4" />
          : src.loading ? <div className="mt-4 space-y-3"><div className="card h-20 animate-pulse" /><div className="card h-40 animate-pulse" /></div>
          : !src.data ? (
            <div className="card mt-4 flex flex-col items-center gap-2 py-8 text-center text-sm text-ink-muted">
              <FileQuestion size={28} strokeWidth={1.5} className="text-ink-faint" />
              <p>Jasa atau penawaran untuk kesepakatan ini tidak ditemukan. Mulai dari halaman jasa atau penawaran yang ingin kamu terima.</p>
              <Link href="/cari" className="btn-ghost mt-2 !py-2">Cari Jasa</Link>
            </div>
          ) : (
          <>
            <div className="card mt-4 grid gap-3 text-sm sm:grid-cols-2"><div><p className="text-xs text-ink-muted">Penyedia</p><p className="font-semibold">{prov?.full_name}</p></div><div><p className="text-xs text-ink-muted">Pekerjaan</p><p className="font-semibold">{f.title}</p></div></div>
            <label className="label">Harga disepakati *</label><CurrencyInput ariaLabel="Harga disepakati" value={f.price} onChange={(v) => setF({ ...f, price: v })} />
            <label className="label">Model harga</label>
            <select className="input" value={f.pm} onChange={(e) => setF({ ...f, pm: e.target.value as PricingModel })}>{Object.entries(PM_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <label className="label">Uang muka / DP (%)</label><input className="input" type="number" min={0} max={100} value={f.dp} onChange={set('dp')} />
            <label className="label">Ketentuan pembayaran *</label><textarea className="input" rows={2} value={f.terms} onChange={set('terms')} placeholder="Contoh: DP 30% sebelum mulai, pelunasan 70% setelah pekerjaan selesai dicek." />
            <label className="label">Ruang lingkup pekerjaan *</label><textarea className="input" rows={4} value={f.scope} onChange={set('scope')} />
            <WarrantyPicker days={wd} desc={wdesc} onDays={setWd} onDesc={setWdesc} />
            <GateNotice />
            {err && <p className="alert-danger mt-4">{err}</p>}
            <button className="btn-primary mt-5 w-full" disabled={busy} onClick={submit}>{busy ? 'Menyimpan…' : 'Buat Kesepakatan & Minta Persetujuan Penyedia'}</button>
          </>
        )}
      </div>
    </RequireAuth>
  );
}
