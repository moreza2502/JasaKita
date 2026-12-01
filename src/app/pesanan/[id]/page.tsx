'use client';
import { useState } from 'react';
import { notFound, useParams } from 'next/navigation';
import { Check, Circle, ShieldAlert, Star } from 'lucide-react';
import PageHeader from '@/components/PageHeader';
import { useAuth } from '@/lib/auth';
import { closeOrder, get, patch, profilesByIds } from '@/lib/db';
import { useLoad } from '@/lib/hooks';
import { friendlyError, errMsg } from '@/lib/format';
import { ErrorState, SkeletonDetail } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';
import { useConfirm, type ConfirmOpts } from '@/components/Confirm';
import { PM_LABEL, rp, warrantyLabel, dateID } from '@/lib/format';
import type { Order } from '@/lib/types';
import { RequireAuth } from '@/components/Gate';
import { Countdown, STATUS_BADGE, STATUS_LABEL, Stepper } from '@/components/OrderStatus';
import ReportButton from '@/components/ReportButton';

export default function PesananDetail() {
  const { id } = useParams<{ id: string }>(); const { user } = useAuth(); const toast = useToast(); const confirm = useConfirm();
  const [claim, setClaim] = useState(''); const [showClaim, setShowClaim] = useState(false); const [rating, setRating] = useState(5); const [review, setReview] = useState(''); const [showClose, setShowClose] = useState(false); const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useLoad(async () => {
    const o = await get('orders', id);
    const pm = o ? await profilesByIds([o.buyer_id, o.provider_id]) : {};
    return { o, buyer: o ? pm[o.buyer_id] || null : null, prov: o ? pm[o.provider_id] || null : null };
  }, [id, user?.id], !!user);
  const o = data?.o || null; const buyer = data?.buyer || null; const prov = data?.prov || null;

  return (
    <RequireAuth>
      {error ? <div className="mx-auto max-w-2xl"><PageHeader back="/pesanan" crumbs={[{ label: 'Pesanan', href: '/pesanan' }]} /><ErrorState message={error} onRetry={reload} className="mt-6" /></div>
        : loading || !data ? <SkeletonDetail />
        : !o ? notFound()
        : !user || (user.id !== o.buyer_id && user.id !== o.provider_id) ? <div className="mx-auto max-w-2xl"><PageHeader back="/pesanan" crumbs={[{ label: 'Pesanan', href: '/pesanan' }]} /><p className="py-10 text-center text-ink-muted">Kamu tidak punya akses ke pesanan ini.</p></div> : (() => {
        const isBuyer = user.id === o.buyer_id, isProv = user.id === o.provider_id;
        const inWarranty = !!o.warranty_ends_at && new Date(o.warranty_ends_at).getTime() > Date.now();
        // Aksi kritikal memakai dialog konfirmasi; hasil & error tampil sebagai toast
        const act = async (p: Partial<Order>, ok: string, ask?: ConfirmOpts) => {
          if (ask && !(await confirm(ask))) return false;
          setBusy(true);
          try { await patch('orders', o.id, p); reload(); toast.success(ok); return true; } // muat ulang: done_at & masa garansi dihitung server
          catch (e) { toast.error(friendlyError(errMsg(e))); return false; } finally { setBusy(false); }
        };
        const approve = (k: 'buyer_ok' | 'provider_ok') => act({ [k]: true }, 'Kesepakatan disetujui.', { title: 'Setujui kesepakatan ini?', message: <>Kamu menyetujui harga <b>{rp(o.agreed_price)}</b>, ketentuan bayar, lingkup kerja, dan garansi seperti tertulis. Kesepakatan menjadi pegangan kedua pihak.</>, confirmLabel: 'Ya, Setujui' });
        const other = isBuyer ? prov : buyer;
        return (
          <div className="mx-auto max-w-2xl">
            <PageHeader back="/pesanan" crumbs={[{ label: 'Pesanan', href: '/pesanan' }, { label: isBuyer ? 'Sebagai Pembeli' : 'Sebagai Penyedia' }]}
              title={o.title} subtitle={<>{isBuyer ? 'Penyedia' : 'Pembeli'}: <b className="font-semibold text-ink">{other?.full_name}</b> · dibuat {dateID(o.created_at)}</>}>
              <div className="mt-3"><span className={STATUS_BADGE[o.status]}>{STATUS_LABEL[o.status]}</span></div>
            </PageHeader>
            <div className="card mt-4"><p className="mb-4 text-xs font-semibold uppercase tracking-wide text-ink-faint">Status pesanan</p><Stepper status={o.status} /></div>

            {(o.status === 'DONE_WARRANTY' || o.status === 'CLAIM') && (
              <div className="card mt-3 text-center"><p className="text-xs text-ink-muted">Sisa masa garansi</p>{o.warranty_ends_at && o.warranty_days > 0 ? <Countdown until={o.warranty_ends_at} /> : <span className="text-ink-muted">Tanpa garansi</span>}</div>
            )}

            <div className="card mt-3 space-y-2 text-sm">
              <p className="font-semibold">Isi Kesepakatan</p>
              <p><span className="text-ink-muted">Harga:</span> <b className="text-accent-ink">{rp(o.agreed_price)}</b> ({PM_LABEL[o.pricing_model]})</p>
              <p><span className="text-ink-muted">Pembayaran:</span> {o.dp_percent ? `DP ${o.dp_percent}% · ` : ''}{o.payment_terms}</p>
              <p><span className="text-ink-muted">Lingkup kerja:</span> {o.scope}</p>
              <p><span className="text-ink-muted">Garansi:</span> {warrantyLabel(o.warranty_days)} · {o.warranty_desc}</p>
              <p className="flex flex-wrap gap-2 pt-1">{([['Pembeli setuju', o.buyer_ok], ['Penyedia setuju', o.provider_ok]] as const).map(([l, ok]) => <span key={l} className={ok ? 'badge-success' : 'badge-neutral'}>{ok ? <Check size={12} strokeWidth={2.25} /> : <Circle size={10} strokeWidth={2} />}{l}</span>)}</p>
            </div>
            {o.claim_note && o.status === 'CLAIM' && <div className="alert-warn mt-3"><p className="flex items-center gap-1.5 font-semibold"><ShieldAlert size={16} strokeWidth={1.75} />Klaim garansi</p><p className="mt-1">{o.claim_note}</p></div>}
            {o.status === 'CLOSED' && <div className="card mt-3 text-sm"><p className="flex items-center gap-2 font-semibold">Ulasan: <span className="inline-flex gap-0.5">{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} strokeWidth={1.75} className={n <= (o.rating || 0) ? 'fill-accent text-accent' : 'text-line'} />)}</span></p><p className="mt-1 text-ink-muted">{o.review || '(tanpa teks)'}</p></div>}

            <div className="mt-4 space-y-2">
              {o.status === 'AGREEMENT' && isProv && !o.provider_ok && <button className="btn-primary w-full" disabled={busy} onClick={() => approve('provider_ok')}>Setujui Kesepakatan</button>}
              {o.status === 'AGREEMENT' && isBuyer && !o.buyer_ok && <button className="btn-primary w-full" disabled={busy} onClick={() => approve('buyer_ok')}>Setujui Kesepakatan</button>}
              {o.status === 'AGREEMENT' && isProv && o.provider_ok && o.buyer_ok && <button className="btn-primary w-full" disabled={busy} onClick={() => act({ status: 'IN_PROGRESS' }, 'Status: sedang dikerjakan.')}>Mulai Mengerjakan</button>}
              {o.status === 'AGREEMENT' && !(o.provider_ok && o.buyer_ok) && <p className="text-center text-xs text-ink-faint">Pekerjaan dimulai setelah kedua pihak menyetujui.</p>}
              {o.status === 'IN_PROGRESS' && isProv && <button className="btn-primary w-full" disabled={busy} onClick={() => act({ status: 'DONE_WARRANTY' }, 'Pekerjaan ditandai selesai. Masa garansi dimulai.', { title: 'Tandai pekerjaan selesai?', message: o.warranty_days > 0 ? `Masa garansi ${o.warranty_days} hari mulai dihitung sekarang. Pastikan pekerjaan sudah dicek bersama pembeli.` : 'Pastikan pekerjaan sudah dicek bersama pembeli.', confirmLabel: 'Ya, Selesai' })}>Tandai Pekerjaan Selesai</button>}
              {o.status === 'IN_PROGRESS' && isBuyer && <p className="text-center text-xs text-ink-faint">Menunggu penyedia menandai pekerjaan selesai.</p>}
              {o.status === 'CLAIM' && isProv && <button className="btn-primary w-full" disabled={busy} onClick={() => act({ status: 'DONE_WARRANTY', claim_note: '' }, 'Klaim ditandai sudah ditangani.', { title: 'Klaim sudah ditangani?', message: 'Pesanan kembali ke masa garansi. Pastikan pembeli sudah puas dengan perbaikannya.', confirmLabel: 'Ya, Sudah Ditangani' })}>Klaim Sudah Ditangani</button>}
              {o.status === 'DONE_WARRANTY' && isBuyer && inWarranty && <button className="btn-ghost w-full" onClick={() => setShowClaim(!showClaim)}>Ajukan Klaim Garansi</button>}
              {showClaim && isBuyer && (
                <div className="card"><textarea className="input" rows={3} value={claim} onChange={(e) => setClaim(e.target.value)} placeholder="Jelaskan masalah yang muncul setelah pekerjaan selesai." />
                  <button className="btn-primary mt-2 w-full" disabled={busy || claim.trim().length < 10} onClick={async () => { if (await act({ status: 'CLAIM', claim_note: claim.trim() }, 'Klaim garansi terkirim ke penyedia.')) setShowClaim(false); }}>Kirim Klaim</button></div>
              )}
              {(o.status === 'DONE_WARRANTY' || o.status === 'CLAIM') && isBuyer && <button className="btn-primary w-full" onClick={() => setShowClose(!showClose)}>Tutup Pesanan & Beri Ulasan</button>}
              {showClose && isBuyer && (
                <div className="card">
                  <div className="flex justify-center gap-1.5">{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-label={`${n} bintang`} onClick={() => setRating(n)} className="rounded-lg p-1 transition hover:scale-110"><Star size={32} strokeWidth={1.5} className={n <= rating ? 'fill-accent text-accent' : 'text-ink-faint/50'} /></button>)}</div>
                  <textarea className="input mt-3" rows={3} value={review} onChange={(e) => setReview(e.target.value)} placeholder="Ceritakan pengalamanmu (opsional)" />
                  <button className="btn-primary mt-2 w-full" disabled={busy} onClick={async () => {
                    if (!(await confirm({ title: 'Tutup pesanan & kirim ulasan?', message: `Rating ${rating} bintang akan tercatat di profil penyedia. Pesanan yang ditutup tidak bisa diklaim garansinya lagi.`, confirmLabel: 'Kirim & Tutup' }))) return;
                    setBusy(true);
                    try { await closeOrder(o, rating, review.trim()); setShowClose(false); toast.success('Terima kasih! Ulasan terkirim dan pesanan ditutup.'); reload(); }
                    catch (e) { toast.error(friendlyError(errMsg(e))); } finally { setBusy(false); }
                  }}>Kirim Ulasan & Tutup</button>
                </div>
              )}
            </div>
            {other && <ReportButton targetId={other.id} />}
          </div>
        );
      })()}
    </RequireAuth>
  );
}
