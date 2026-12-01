'use client';
import { useState } from 'react';
import { Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { aiFetch, guard } from '@/lib/aiclient';
import type { ListingSuggestion } from '@/lib/aiSchemas';
import { friendlyError, errMsg } from '@/lib/format';
import { useDraft } from '@/lib/hooks';
import type { Mode, Service } from '@/lib/types';
import { GateNotice, useGate } from './Gate';
import LocationPicker, { type Loc } from './LocationPicker';
import WarrantyPicker from './WarrantyPicker';
import CurrencyInput from './CurrencyInput';
import { CategoryPicker, useTree } from './CategoryPicker';
import DraftStatus from './DraftStatus';

export type ServicePayload = Pick<Service, 'category' | 'subcategory' | 'categories' | 'items' | 'title' | 'description' | 'price_hourly' | 'price_daily' | 'price_project' | 'warranty_days' | 'warranty_desc' | 'mode' | 'province' | 'city' | 'district' | 'tags'>;

interface F {
  items: string[]; cats: string[]; title: string; desc: string;
  on: { h: boolean; d: boolean; p: boolean }; price: { h: string; d: string; p: string };
  wd: number; wdesc: string; mode: Mode; loc: Loc; tags: string;
}
const EMPTY: F = { items: [], cats: [], title: '', desc: '', on: { h: false, d: false, p: true }, price: { h: '', d: '', p: '' }, wd: 14, wdesc: '', mode: 'ONSITE', loc: { province: '', city: '', district: '' }, tags: '' };
const fromService = (s: Service): F => ({
  items: s.items?.length ? s.items : s.subcategory ? [s.subcategory] : [], cats: s.categories?.length ? s.categories : s.category ? [s.category] : [],
  title: s.title, desc: s.description,
  on: { h: !!s.price_hourly, d: !!s.price_daily, p: !!s.price_project },
  price: { h: s.price_hourly ? String(s.price_hourly) : '', d: s.price_daily ? String(s.price_daily) : '', p: s.price_project ? String(s.price_project) : '' },
  wd: s.warranty_days, wdesc: s.warranty_desc, mode: s.mode, loc: { province: s.province, city: s.city, district: s.district }, tags: (s.tags || []).join(', '),
});

/**
 * Form jasa bersama untuk /jasa/baru dan /jasa/[id]/edit.
 * - `draftKey`: aktifkan auto-save draf di localStorage (untuk form baru).
 * - `requireGate`: wajib profil lengkap (membuat jasa baru); mengedit jasa sendiri tidak memerlukannya.
 * Setiap simpan melewati AI Content Guard sebelum `onSubmit` dipanggil.
 */
export default function ServiceForm({ initial, draftKey = null, requireGate = true, submitLabel, onSubmit }: {
  initial?: Service; draftKey?: string | null; requireGate?: boolean; submitLabel: string; onSubmit: (row: ServicePayload) => Promise<void>;
}) {
  const { user } = useAuth(); const { ok } = useGate(); const tree = useTree();
  const [f, setF] = useState<F>(() => (initial ? fromService(initial) : EMPTY));
  const set = <K extends keyof F>(k: K, v: F[K]) => setF((x) => ({ ...x, [k]: v }));
  const [raw, setRaw] = useState(''); const [aiBusy, setAiBusy] = useState(false); const [aiNote, setAiNote] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const draft = useDraft<F>(draftKey, f, (v) => setF({ ...EMPTY, ...v }));

  async function fill() {
    setAiBusy(true); setAiNote(''); setErr('');
    try {
      const j = await aiFetch<ListingSuggestion>('/api/ai/listing', { text: raw });
      const valid: string[] = (j.items || []).filter((i: string) => tree.some((g) => g.cats.some((c) => c.items.includes(i))));
      const pm: string[] = j.pricing_models || [];
      setF((x) => ({
        ...x, items: valid, cats: tree.flatMap((g) => g.cats).filter((c) => c.items.some((i) => valid.includes(i))).map((c) => c.name),
        title: j.title || '', desc: j.description || '', tags: (j.tags || []).join(', '),
        on: { h: pm.includes('HOURLY'), d: pm.includes('DAILY'), p: pm.includes('PROJECT') },
        wdesc: j.warranty_suggestion && !x.wdesc ? j.warranty_suggestion : x.wdesc,
      }));
      setAiNote((j.simulated ? 'Hasil simulasi (tanpa Gemini). ' : '') + (valid.length ? '' : 'AI belum menemukan kategori yang cocok, pilih manual di bawah. ') + 'Periksa dan sesuaikan, lalu isi harga sesuai kemampuanmu.');
    } catch (e) { setErr(errMsg(e) || 'AI gagal, isi manual saja.'); } finally { setAiBusy(false); }
  }

  async function submit() {
    setErr('');
    if (requireGate && !ok) return setErr('Lengkapi data wajib profil dulu (foto, WhatsApp, domisili, email). Isian form ini tersimpan otomatis sebagai draf.');
    const n = (v: string) => (v ? Number(v.replace(/\D/g, '')) : 0);
    const h = f.on.h ? n(f.price.h) : 0, d = f.on.d ? n(f.price.d) : 0, p = f.on.p ? n(f.price.p) : 0;
    if (!f.items.length) return setErr('Pilih minimal satu layanan pada bagian Kategori & Layanan.');
    if (f.title.trim().length < 8) return setErr('Judul minimal 8 karakter.');
    if (f.desc.trim().length < 30) return setErr('Deskripsi minimal 30 karakter.');
    if (!h && !d && !p) return setErr('Aktifkan minimal satu model harga dan isi nominalnya.');
    if (f.wdesc.trim().length < 10) return setErr('Cakupan layanan purna jual wajib diisi (minimal 10 karakter).');
    if (f.mode !== 'REMOTE' && !(f.loc.province && f.loc.city && f.loc.district)) return setErr('Pilih Provinsi, Kota/Kabupaten, dan Kecamatan untuk layanan On-Site.');
    setBusy(true);
    try {
      const v = await guard('service', f.title, f.desc + ' ' + f.tags, user!.id);
      if (!v.ok) { setErr(v.reason); return; }
      await onSubmit({
        category: f.cats[0] || '', subcategory: f.items[0], categories: f.cats, items: f.items, title: f.title.trim(), description: f.desc.trim(),
        price_hourly: h || null, price_daily: d || null, price_project: p || null, warranty_days: f.wd, warranty_desc: f.wdesc.trim(), mode: f.mode,
        province: f.mode === 'REMOTE' ? '' : f.loc.province, city: f.mode === 'REMOTE' ? '' : f.loc.city, district: f.mode === 'REMOTE' ? '' : f.loc.district,
        tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 8),
      });
      draft.clear();
    } catch (e) { setErr(friendlyError(errMsg(e))); } finally { setBusy(false); }
  }

  const tierRow = (k: 'h' | 'd' | 'p', label: string, unit: string) => (
    <div className={`mt-2 flex flex-wrap items-center gap-3 rounded-xl border p-3 transition sm:flex-nowrap ${f.on[k] ? 'border-primary/40 bg-primary/5' : 'border-line bg-card'}`}>
      <label className="flex flex-1 cursor-pointer items-center gap-3">
        <input type="checkbox" className="h-4 w-4 accent-primary" checked={f.on[k]} onChange={(e) => set('on', { ...f.on, [k]: e.target.checked })} />
        <span className="text-sm">{label}</span>
      </label>
      <CurrencyInput className="w-full sm:w-52" ariaLabel={`Harga ${label}`} disabled={!f.on[k]} suffix={unit} placeholder="0" value={f.price[k]} onChange={(v) => set('price', { ...f.price, [k]: v })} />
    </div>
  );

  return (
    <>
      <DraftStatus enabled={!!draftKey} restored={draft.restored} savedAt={draft.savedAt} onClear={() => { draft.clear(); setF(EMPTY); }} />
      {!initial && (
        <div className="card mt-4">
          <p className="flex items-center gap-2 text-sm font-semibold"><span className="grid h-7 w-7 place-items-center rounded-lg bg-accent/15 text-accent-ink"><Sparkles size={16} strokeWidth={1.75} /></span>Ceritakan keahlianmu dengan bahasa sehari-hari</p>
          <textarea className="input mt-2" rows={3} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="Contoh: saya tukang cat, 10 tahun pengalaman, bisa cat rumah dan ruko, area Depok dan Bogor" />
          <button className="btn-primary mt-2 w-full" disabled={aiBusy || raw.trim().length < 10} onClick={fill}>{aiBusy ? 'AI sedang mengisi…' : 'Bantu Isi dengan AI'}</button>
          {aiNote && <p className="alert-success mt-2 !p-2.5 text-xs">{aiNote}</p>}
        </div>
      )}

      <label className="label">Kategori & layanan yang kamu tawarkan * (boleh pilih lebih dari satu, atau semua)</label>
      <CategoryPicker value={f.items} onChange={(i, c) => setF((x) => ({ ...x, items: i, cats: c }))} />

      <label className="label" htmlFor="sf-title">Judul jasa *</label><input id="sf-title" className="input" value={f.title} onChange={(e) => set('title', e.target.value)} maxLength={90} />
      <label className="label" htmlFor="sf-desc">Deskripsi *</label><textarea id="sf-desc" className="input" rows={5} value={f.desc} onChange={(e) => set('desc', e.target.value)} />

      <label className="label">Model harga (aktifkan satu atau lebih) *</label>
      {tierRow('h', 'Per Jam', 'jam')}{tierRow('d', 'Harian', 'hari')}{tierRow('p', 'Per Proyek / Borongan', 'proyek')}

      <WarrantyPicker days={f.wd} desc={f.wdesc} onDays={(v) => set('wd', v)} onDesc={(v) => set('wdesc', v)} />

      <label className="label" htmlFor="sf-mode">Mode layanan *</label>
      <select id="sf-mode" className="input" value={f.mode} onChange={(e) => set('mode', e.target.value as Mode)}>
        <option value="ONSITE">On-Site (Datang ke Lokasi)</option><option value="REMOTE">Remote / Online (seluruh Indonesia)</option><option value="BOTH">Keduanya (On-Site & Remote)</option>
      </select>
      {f.mode !== 'REMOTE' && <div className="mt-2"><LocationPicker value={f.loc} onChange={(v) => set('loc', v)} /></div>}
      <label className="label" htmlFor="sf-tags">Tag pencarian (pisahkan dengan koma)</label><input id="sf-tags" className="input" value={f.tags} onChange={(e) => set('tags', e.target.value)} placeholder="cat tembok, ruko, depok" />

      {requireGate && <GateNotice />}
      {err && <p className="alert-danger mt-4" role="alert">{err}</p>}
      <button className="btn-primary mt-5 w-full" disabled={busy} onClick={submit}>{busy ? <><Loader2 size={16} className="animate-spin" />Memeriksa & menyimpan…</> : submitLabel}</button>
      <p className="mt-2 flex items-center justify-center gap-1 text-center text-[11px] text-ink-faint"><ShieldCheck size={12} strokeWidth={1.75} />Setiap listing diperiksa AI Content Guard sebelum tayang.</p>
    </>
  );
}
