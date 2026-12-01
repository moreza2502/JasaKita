'use client';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { guard } from '@/lib/aiclient';
import { friendlyError, errMsg } from '@/lib/format';
import { useDraft } from '@/lib/hooks';
import type { JobRequest, Mode, PricingModel } from '@/lib/types';
import { GateNotice, useGate } from './Gate';
import LocationPicker, { type Loc } from './LocationPicker';
import CurrencyInput from './CurrencyInput';
import { CategoryPicker } from './CategoryPicker';
import DraftStatus from './DraftStatus';

export type RequestPayload = Pick<JobRequest, 'title' | 'description' | 'category' | 'item' | 'mode' | 'province' | 'city' | 'district' | 'pricing_model' | 'budget'>;
interface F { sel: string[]; cats: string[]; title: string; desc: string; mode: Mode; loc: Loc; pm: PricingModel; budget: string }
const EMPTY: F = { sel: [], cats: [], title: '', desc: '', mode: 'ONSITE', loc: { province: '', city: '', district: '' }, pm: 'PROJECT', budget: '' };
const fromReq = (r: JobRequest): F => ({
  sel: r.item ? [r.item] : [], cats: r.category ? [r.category] : [], title: r.title, desc: r.description, mode: r.mode === 'REMOTE' ? 'REMOTE' : 'ONSITE',
  loc: { province: r.province, city: r.city, district: r.district }, pm: r.pricing_model, budget: String(r.budget || ''),
});

/** Form permintaan bersama untuk /permintaan/baru dan /permintaan/[id]/edit */
export default function RequestForm({ initial, draftKey = null, requireGate = true, submitLabel, onSubmit }: {
  initial?: JobRequest; draftKey?: string | null; requireGate?: boolean; submitLabel: string; onSubmit: (row: RequestPayload) => Promise<void>;
}) {
  const { user } = useAuth(); const { ok } = useGate();
  const [f, setF] = useState<F>(() => (initial ? fromReq(initial) : EMPTY));
  const set = <K extends keyof F>(k: K, v: F[K]) => setF((x) => ({ ...x, [k]: v }));
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const draft = useDraft<F>(draftKey, f, (v) => setF({ ...EMPTY, ...v }));

  async function submit() {
    setErr('');
    if (requireGate && !ok) return setErr('Lengkapi data wajib profil dulu (foto, WhatsApp, domisili, email). Isian form ini tersimpan otomatis sebagai draf.');
    // Permintaan lama (sebelum kolom `item` ada) boleh disimpan dengan kategorinya saja
    if (!f.sel.length && !(initial && f.cats.length)) return setErr('Pilih jenis jasa yang kamu butuhkan.');
    if (f.title.trim().length < 8) return setErr('Judul minimal 8 karakter.');
    if (f.desc.trim().length < 20) return setErr('Jelaskan masalahmu minimal 20 karakter.');
    if (!Number(f.budget)) return setErr('Isi estimasi budget.');
    if (f.mode === 'ONSITE' && !(f.loc.province && f.loc.city && f.loc.district)) return setErr('Pilih lokasi lengkap untuk layanan On-Site.');
    setBusy(true);
    try {
      const v = await guard('request', f.title, f.desc, user!.id);
      if (!v.ok) { setErr(v.reason); return; }
      const remote = f.mode === 'REMOTE';
      await onSubmit({ title: f.title.trim(), description: f.desc.trim(), category: f.cats[0] || '', item: f.sel[0] || '', mode: f.mode, province: remote ? '' : f.loc.province, city: remote ? '' : f.loc.city, district: remote ? '' : f.loc.district, pricing_model: f.pm, budget: Number(f.budget) });
      draft.clear();
    } catch (e) { setErr(friendlyError(errMsg(e))); } finally { setBusy(false); }
  }

  return (
    <>
      <DraftStatus enabled={!!draftKey} restored={draft.restored} savedAt={draft.savedAt} onClear={() => { draft.clear(); setF(EMPTY); }} />
      <label className="label">Jasa apa yang kamu butuhkan? *</label>
      {initial && !f.sel.length && f.cats[0] && <p className="mb-2 text-xs text-ink-muted">Kategori saat ini: <b className="font-semibold text-ink">{f.cats[0]}</b>. Pilih layanan spesifik di bawah bila ingin memperjelas (opsional).</p>}
      <CategoryPicker multi={false} value={f.sel} onChange={(i, c) => setF((x) => ({ ...x, sel: i, cats: c }))} />
      <label className="label" htmlFor="rf-title">Judul *</label><input id="rf-title" className="input" value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="Contoh: Atap rumah bocor di Sawangan" />
      <label className="label" htmlFor="rf-desc">Masalah / kebutuhan *</label><textarea id="rf-desc" className="input" rows={5} value={f.desc} onChange={(e) => set('desc', e.target.value)} />
      <label className="label" htmlFor="rf-mode">Mode *</label>
      <select id="rf-mode" className="input" value={f.mode} onChange={(e) => set('mode', e.target.value as Mode)}><option value="ONSITE">On-Site (penyedia datang ke lokasi)</option><option value="REMOTE">Remote / Online</option></select>
      {f.mode === 'ONSITE' && <div className="mt-2"><LocationPicker value={f.loc} onChange={(v) => set('loc', v)} /></div>}
      <div className="grid gap-x-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="rf-pm">Model harga yang diinginkan</label>
          <select id="rf-pm" className="input" value={f.pm} onChange={(e) => set('pm', e.target.value as PricingModel)}><option value="HOURLY">Per Jam</option><option value="DAILY">Harian</option><option value="PROJECT">Per Proyek</option></select></div>
        <div><label className="label" htmlFor="rf-budget">Estimasi budget *</label><CurrencyInput id="rf-budget" value={f.budget} onChange={(v) => set('budget', v)} placeholder="1.500.000" /></div>
      </div>
      {requireGate && <GateNotice />}
      {err && <p className="alert-danger mt-4" role="alert">{err}</p>}
      <button className="btn-primary mt-5 w-full" disabled={busy} onClick={submit}>{busy ? <><Loader2 size={16} className="animate-spin" />Memeriksa & menyimpan…</> : submitLabel}</button>
    </>
  );
}
