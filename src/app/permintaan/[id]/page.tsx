'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Loader2, Lock, LockOpen, MapPin, MessageCircle, Pencil, ShieldCheck } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { notFound, useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { get, getContactForInteraction, insert, list, patch, profilesByIds } from '@/lib/db';
import { useLoad } from '@/lib/hooks';
import CurrencyInput from '@/components/CurrencyInput';
import { ErrorState, SkeletonDetail } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/Confirm';
import { MODE_LABEL, PM_LABEL, rp, warrantyLabel } from '@/lib/format';
import type { PricingModel } from '@/lib/types';
import { Avatar, NewBadge, TrustBadge } from '@/components/Badges';
import { GateBanner, GateNotice, useGate } from '@/components/Gate';
import { errMsg, friendlyError, waLink } from '@/lib/format';
import WarrantyPicker from '@/components/WarrantyPicker';
import ReportButton from '@/components/ReportButton';

export default function PermintaanDetail() {
  const { id } = useParams<{ id: string }>(); const { user } = useAuth(); const { ok } = useGate(); const toast = useToast(); const confirm = useConfirm();
  const [form, setForm] = useState<{ pm: PricingModel; price: string; duration: string; note: string }>({ pm: 'PROJECT', price: '', duration: '', note: '' }); const [wd, setWd] = useState(14); const [wdesc, setWdesc] = useState('');
  const [err, setErr] = useState(''); const [sending, setSending] = useState(false); const [busy, setBusy] = useState(false);

  // Hanya profil pembeli + penyedia yang menawar (bukan seluruh tabel profiles)
  const { data, loading, error, reload, setData } = useLoad(async () => {
    const r = await get('requests', id);
    const bids = r && user ? await list('bids', { request_id: id }) : [];
    const pm = r ? await profilesByIds([r.buyer_id, ...bids.map((b) => b.provider_id)]) : {};
    return { r, bids, pm };
  }, [id, user?.id]);
  useEffect(() => { if (data?.r) setForm((f) => ({ ...f, pm: data.r!.pricing_model })); }, [data?.r?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <div className="mx-auto max-w-2xl"><PageHeader back="/permintaan" crumbs={[{ label: 'Permintaan', href: '/permintaan' }]} /><ErrorState message={error} onRetry={reload} className="mt-6" /></div>;
  if (loading || !data) return <SkeletonDetail />;
  const { r, bids, pm } = data;
  if (!r) notFound();
  const owner = user?.id === r.buyer_id; const buyer = pm[r.buyer_id];
  const myBid = bids.find((b) => b.provider_id === user?.id);
  const accepted = bids.some((b) => b.status === 'ACCEPTED');

  async function setStatus(status: 'OPEN' | 'CLOSED') {
    if (status === 'CLOSED' && !(await confirm({ title: 'Tutup permintaan ini?', message: 'Permintaan tidak lagi tampil di papan dan penyedia tidak bisa mengirim penawaran baru. Kamu bisa membukanya kembali nanti.', confirmLabel: 'Tutup Permintaan' }))) return;
    setBusy(true);
    try { await patch('requests', r!.id, { status }); setData((d) => ({ ...d!, r: { ...d!.r!, status } })); toast.success(status === 'CLOSED' ? 'Permintaan ditutup.' : 'Permintaan dibuka kembali.'); }
    catch (e) { toast.error(friendlyError(errMsg(e))); } finally { setBusy(false); }
  }

  async function send() {
    setErr('');
    if (!ok) return setErr('Lengkapi data wajib profil dulu (lihat kotak kuning di atas tombol).');
    if (!Number(form.price)) return setErr('Isi harga penawaran.');
    if (!form.duration.trim()) return setErr('Isi estimasi durasi pengerjaan.');
    if (wdesc.trim().length < 10) return setErr('Cakupan garansi wajib diisi.');
    setSending(true);
    try {
      await insert('bids', { request_id: id, provider_id: user!.id, pricing_model: form.pm, price: Number(form.price), duration: form.duration.trim(), warranty_days: wd, warranty_desc: wdesc.trim(), note: form.note.trim(), status: 'PENDING' });
      toast.success('Penawaran terkirim ke pembeli.'); reload();
    } catch (e) { setErr(friendlyError(errMsg(e))); } finally { setSending(false); }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader back="/permintaan" crumbs={[{ label: 'Permintaan', href: '/permintaan' }, { label: r.category || 'Detail' }]} />
      <div className="mt-4 flex flex-wrap gap-2 text-[11px]"><span className="chip">{r.category}</span><span className={r.status === 'OPEN' ? 'badge-success' : 'badge-neutral'}>{r.status === 'OPEN' ? 'Terbuka' : 'Ditutup'}</span></div>
      <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight md:text-3xl">{r.title}</h1>
      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/90">{r.description}</p>
      <div className="card mt-4 text-sm space-y-1">
        <p>Budget: <b className="text-accent-ink">{rp(r.budget)}</b> <span className="text-ink-faint">· {PM_LABEL[r.pricing_model]}</span></p>
        <p className="flex flex-wrap items-center gap-1.5">{MODE_LABEL[r.mode]}{r.mode !== 'REMOTE' && r.city && <><span className="text-ink-faint">·</span><MapPin size={14} strokeWidth={1.75} className="text-ink-muted" />{r.district}, {r.city}</>}</p>
        {buyer && <div className="flex items-center gap-2 pt-2"><Avatar p={buyer} size={28} /><span>{buyer.full_name}</span><NewBadge p={buyer} /></div>}
      </div>

      {owner && (
        <div className="card mt-4">
          <p className="text-sm font-semibold">Kelola permintaanmu</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            {accepted ? <p className="flex-1 text-xs text-ink-muted">Penawaran sudah diterima, jadi permintaan ini tidak bisa diedit atau dibuka kembali.</p> : (
              <>
                <Link href={`/permintaan/${r.id}/edit`} className="btn-ghost flex-1"><Pencil size={16} strokeWidth={1.75} />Edit Permintaan</Link>
                {r.status === 'OPEN'
                  ? <button className="btn-ghost flex-1" disabled={busy} onClick={() => setStatus('CLOSED')}><Lock size={16} strokeWidth={1.75} />Tutup Permintaan</button>
                  : <button className="btn-primary flex-1" disabled={busy} onClick={() => setStatus('OPEN')}><LockOpen size={16} strokeWidth={1.75} />Buka Kembali</button>}
              </>
            )}
          </div>
        </div>
      )}

      {!user && <Link href={`/masuk?next=${encodeURIComponent('/permintaan/' + id)}`} className="btn-primary mt-4 w-full">Masuk untuk mengirim penawaran</Link>}

      {owner && (
        <>
          <h2 className="mt-6 font-bold">Penawaran masuk ({bids.length})</h2>
          <div className="mt-3 space-y-3">
            {bids.map((b) => (
              <div key={b.id} className="card">
                <div className="flex items-center gap-2"><Avatar p={pm[b.provider_id]} size={32} /><span className="font-semibold">{pm[b.provider_id]?.full_name}</span>{pm[b.provider_id] && <><NewBadge p={pm[b.provider_id]} /><TrustBadge p={pm[b.provider_id]} /></>}</div>
                <p className="mt-2 text-sm"><b className="text-accent-ink">{rp(b.price)}</b> · {PM_LABEL[b.pricing_model]} · {b.duration}</p>
                <p className="mt-1 flex items-start gap-1.5 text-sm text-ink-muted"><ShieldCheck size={15} strokeWidth={1.75} className="mt-0.5 shrink-0 text-primary" /><span>{warrantyLabel(b.warranty_days)}: {b.warranty_desc}</span></p>
                {b.note && <p className="mt-1 text-sm text-ink-muted">“{b.note}”</p>}
                <BidContact providerId={b.provider_id} me={user!.id} name={pm[b.provider_id]?.full_name || ''} title={r.title} />
                {b.status === 'PENDING' && r.status === 'OPEN' ? <Link href={`/pesanan/baru?bid=${b.id}`} className="btn-primary mt-3 w-full">Terima & Buat Kesepakatan</Link> : b.status === 'ACCEPTED' ? <p className="mt-2"><span className="badge-success"><Check size={12} strokeWidth={2.25} />Diterima</span></p> : null}
              </div>
            ))}
            {!bids.length && <div className="card py-6 text-center text-sm text-ink-muted">Belum ada penawaran.</div>}
          </div>
        </>
      )}

      {user && !owner && r.status === 'OPEN' && (
        <div className="mt-6">
          <h2 className="font-bold">Kirim penawaran</h2>
          <GateBanner draft={false} />
          {myBid ? <div className="alert-success mt-3 flex items-start gap-2"><Check size={16} strokeWidth={2} className="mt-0.5 shrink-0" /><span>Penawaranmu sudah terkirim{myBid ? `: ${rp(myBid.price)} (${PM_LABEL[myBid.pricing_model]})` : ''}. Pembeli akan menghubungimu.</span></div> : (
            <>
              <label className="label">Model harga</label>
              <select className="input" value={form.pm} onChange={(e) => setForm({ ...form, pm: e.target.value as PricingModel })}><option value="HOURLY">Per Jam</option><option value="DAILY">Harian</option><option value="PROJECT">Per Proyek</option></select>
              <label className="label">Harga penawaran *</label><CurrencyInput ariaLabel="Harga penawaran" value={form.price} onChange={(v) => setForm({ ...form, price: v })} />
              <label className="label">Estimasi durasi *</label><input className="input" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="2 hari / 1 minggu" />
              <WarrantyPicker days={wd} desc={wdesc} onDays={setWd} onDesc={setWdesc} />
              <label className="label">Catatan untuk pembeli</label><textarea className="input" rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              <GateNotice />
              {err && <p className="alert-danger mt-3">{err}</p>}
              <button className="btn-primary mt-4 w-full" disabled={sending} onClick={send}>{sending ? <><Loader2 size={16} className="animate-spin" />Mengirim…</> : 'Kirim Penawaran'}</button>
            </>
          )}
        </div>
      )}
      {!owner && buyer && <ReportButton targetId={buyer.id} />}
    </div>
  );
}

/** Pemilik permintaan menghubungi penawar. Nomor diambil lewat RPC (syarat: penyedia menawar permintaanmu). */
function BidContact({ providerId, me, name, title }: { providerId: string; me: string; name: string; title: string }) {
  const toast = useToast(); const [busy, setBusy] = useState(false);
  const open = async () => {
    setBusy(true);
    try {
      const wa = await getContactForInteraction(providerId, me);
      if (!wa) { toast.info('Penyedia ini belum mencantumkan nomor WhatsApp.'); return; }
      window.open(waLink(wa, `Halo ${name}, saya pemilik permintaan "${title}" di JasaKita. Saya ingin bertanya soal penawaran Anda.`), '_blank', 'noopener,noreferrer');
    } catch (e) { toast.error(friendlyError(errMsg(e))); } finally { setBusy(false); }
  };
  return <button type="button" className="btn-ghost mt-3 w-full !py-2" disabled={busy} onClick={open}>{busy ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} strokeWidth={1.75} />}Tanya via WhatsApp</button>;
}
