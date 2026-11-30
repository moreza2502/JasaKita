'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { list, profileMap } from '@/lib/db';
import { PM_LABEL } from '@/lib/format';
import { avgRating } from '@/lib/trust';
import { useQ } from '@/lib/hooks';
import type { Profile, Service } from '@/lib/types';
import type { Cat, Group } from '@/lib/constants';
import ProviderCard from '@/components/ProviderCard';
import LocationPicker, { Loc } from '@/components/LocationPicker';
import { CategoryBrowse, Flt, Tile, useTree } from '@/components/CategoryPicker';

const eq = (a: string, b: string) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

export default function Cari() {
  const tree = useTree();
  const [all, setAll] = useState<Service[]>([]); const [pm, setPm] = useState<Record<string, Profile>>({});
  const [q, setQ] = useState(''); const [flt, setFlt] = useState<Flt>({}); const [mode, setMode] = useState(''); const [tier, setTier] = useState('');
  const [loc, setLoc] = useState<Loc>({ province: '', city: '', district: '' }); const [showF, setShowF] = useState(false);
  const [ai, setAi] = useState(''); const [aiBusy, setAiBusy] = useState(false); const [aiRes, setAiRes] = useState<any>(null); const [aiErr, setAiErr] = useState('');
  const gQ = useQ('g'); const cQ = useQ('c'); const aiQ = useQ('ai');
  useEffect(() => { if (gQ) setFlt({ g: gQ, c: cQ || undefined }); }, [gQ, cQ]);
  useEffect(() => {
    (async () => {
      const [s, m] = await Promise.all([list<Service>('services', { is_active: true }), profileMap()]);
      setPm(m); setAll(s.filter((x) => m[x.provider_id]?.status !== 'SUSPENDED'));
    })().catch(console.error);
  }, []);

  const rows = useMemo(() => all.filter((s) => {
    const cats = s.categories?.length ? s.categories : [s.category]; const items = s.items || [];
    if (flt.i) { if (!items.includes(flt.i)) return false; }
    else if (flt.c) { if (!cats.includes(flt.c)) return false; }
    else if (flt.g) { const names = tree.find((g) => g.id === flt.g)?.cats.map((c) => c.name) || []; if (!cats.some((c) => names.includes(c))) return false; }
    if (mode === 'ONSITE' && s.mode === 'REMOTE') return false;
    if (mode === 'REMOTE' && s.mode === 'ONSITE') return false;
    if (tier === 'HOURLY' && !s.price_hourly) return false;
    if (tier === 'DAILY' && !s.price_daily) return false;
    if (tier === 'PROJECT' && !s.price_project) return false;
    // Filter lokasi ketat untuk layanan On-Site; Remote berlaku se-Indonesia
    if (s.mode !== 'REMOTE' && (loc.province || loc.city || loc.district)) {
      if (loc.province && !eq(s.province, loc.province)) return false;
      if (loc.city && !eq(s.city, loc.city)) return false;
      if (loc.district && !eq(s.district, loc.district)) return false;
    }
    if (q) { const h = `${s.title} ${s.description} ${cats.join(' ')} ${items.join(' ')} ${(s.tags || []).join(' ')}`.toLowerCase(); if (!q.toLowerCase().split(/\s+/).every((w) => h.includes(w))) return false; }
    return true;
  }), [all, q, flt, mode, tier, loc, tree]);

  const ranked = useMemo(() => (aiRes ? (aiRes.ranked_ids as string[]).map((id) => all.find((s) => s.id === id)).filter(Boolean) as Service[] : []), [aiRes, all]);
  // Kategori yang cocok menurut AI (hanya ini yang ditampilkan setelah AI menemukan hasil)
  const aiCats = useMemo(() => {
    if (!aiRes) return [] as { g: Group; c: Cat }[];
    const names = new Set<string>([...(aiRes.categories || []), ...ranked.flatMap((s) => (s.categories?.length ? s.categories : [s.category]))]);
    const out: { g: Group; c: Cat }[] = [];
    tree.forEach((g) => g.cats.forEach((c) => { if (names.has(c.name)) out.push({ g, c }); }));
    return out.slice(0, 3);
  }, [aiRes, ranked, tree]);
  useEffect(() => { if (aiRes) setFlt(aiCats.length === 1 ? { g: aiCats[0].g.id, c: aiCats[0].c.name } : {}); }, [aiRes]); // eslint-disable-line

  const rank = (id: string) => { const i = aiRes?.ranked_ids?.indexOf(id); return i == null || i < 0 ? 999 : i; };
  const aiOnly = !!aiRes && !flt.c && !flt.i;
  const shown = aiOnly ? ranked : [...rows].sort((a, b) => rank(a.id) - rank(b.id));
  const openCat = flt.c ? aiCats.find((x) => x.c.name === flt.c)?.c : undefined;

  async function askAi() {
    setAiErr(''); setAiRes(null); setAiBusy(true);
    try {
      const compact = all.map((s) => ({ id: s.id, title: s.title, categories: s.categories, items: s.items, tags: s.tags, mode: s.mode, city: s.city, provider: pm[s.provider_id]?.full_name, rating: Number(avgRating(pm[s.provider_id] || ({ rating_count: 0, rating_sum: 0 } as any)).toFixed(1)) }));
      const r = await fetch('/api/ai/match', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: ai, services: compact }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Gagal');
      setAiRes(j);
    } catch (e: any) { setAiErr(e.message); } finally { setAiBusy(false); }
  }

  return (
    <div className="pt-5">
      <h1 className="text-2xl font-extrabold">Cari Jasa</h1>

      <div className={`card mt-4 ${aiQ ? 'border-primary' : ''}`}>
        <p className="text-sm font-semibold">✨ Cari Jasa dengan AI</p>
        <textarea className="input mt-2" rows={2} value={ai} onChange={(e) => setAi(e.target.value)} placeholder="Contoh: kipas angin saya mati, rumah di Depok" />
        <button className="btn-primary mt-2 w-full" disabled={aiBusy || ai.trim().length < 4} onClick={askAi}>{aiBusy ? 'AI sedang mencari…' : 'Tanya AI'}</button>
        {aiErr && <p className="mt-2 text-sm text-red-300">{aiErr}</p>}
        {aiRes && (
          <div className="mt-3 space-y-2 text-sm">
            <p>{aiRes.summary}</p>
            <p><span className="text-white/60">Model harga disarankan:</span> <b className="text-gold">{PM_LABEL[aiRes.pricing_model] || aiRes.pricing_model}</b>. {aiRes.pricing_reason}</p>
            <p><span className="text-white/60">Saran garansi:</span> {aiRes.warranty_advice}</p>
          </div>
        )}
      </div>

      {aiRes ? (
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Kategori yang cocok</h2>
            <button className="text-xs text-gold underline" onClick={() => { setAiRes(null); setFlt({}); }}>Tampilkan semua kategori</button>
          </div>
          {aiCats.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              {(flt.c ? aiCats.filter((x) => x.c.name === flt.c) : aiCats).map(({ g, c }) => (
                <Tile key={c.name} icon={c.icon} label={c.name} sub={`${c.items.length} layanan`} onClick={() => setFlt(flt.c === c.name ? {} : { g: g.id, c: c.name })} />
              ))}
            </div>
          ) : <p className="text-sm text-white/60">AI belum menemukan kategori yang pas. Coba ceritakan dengan kata lain, atau <button className="text-gold underline" onClick={() => { setAiRes(null); setFlt({}); }}>pilih kategori sendiri</button>.</p>}
          {openCat && (
            <div className="mt-4">
              <p className="mb-2 text-xs text-white/60">Pilih layanan yang kamu butuhkan:</p>
              <div className="flex flex-wrap gap-2">
                {openCat.items.map((i) => (
                  <button type="button" key={i} onClick={() => setFlt({ ...flt, i: flt.i === i ? undefined : i })}
                    className={`chip !py-2 text-[13px] ${flt.i === i ? '!border-gold !text-gold' : (aiRes.items || []).includes(i) ? '!border-primary' : ''}`}>{i}{(aiRes.items || []).includes(i) && flt.i !== i ? ' ✨' : ''}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <h2 className="mb-3 mt-6 font-bold">Pilih kategori</h2>
          <CategoryBrowse value={flt} onChange={setFlt} />
        </>
      )}

      <div className="mt-5 flex gap-2">
        <input className="input" placeholder="Atau ketik: atap bocor, cuci AC, website…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-ghost" onClick={() => setShowF(!showF)}>Filter</button>
      </div>
      {showF && (
        <div className="card mt-3">
          <label className="label !mt-0">Mode layanan</label>
          <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}><option value="">Semua</option><option value="ONSITE">On-Site (datang ke lokasi)</option><option value="REMOTE">Remote / Online</option></select>
          <label className="label">Model harga</label>
          <select className="input" value={tier} onChange={(e) => setTier(e.target.value)}><option value="">Semua</option><option value="HOURLY">Per Jam</option><option value="DAILY">Harian</option><option value="PROJECT">Per Proyek</option></select>
          <label className="label">Lokasi (untuk layanan On-Site)</label>
          <LocationPicker any value={loc} onChange={setLoc} />
        </div>
      )}

      <h2 className="mt-6 font-bold">{aiOnly ? 'Penyedia yang paling cocok' : flt.i ? `Penyedia: ${flt.i}` : 'Daftar penyedia jasa'}</h2>
      <p className="mt-1 text-xs text-white/50">{shown.length} penyedia ditemukan · ketuk harga untuk langsung memilih Per Jam / Per Hari / Paket</p>
      <div className="mt-3 space-y-3">
        {shown.map((s) => <ProviderCard key={s.id} s={s} p={pm[s.provider_id]} />)}
        {!shown.length && <div className="card text-center text-sm text-white/60">Belum ada penyedia yang cocok. Coba ubah filter atau <Link href="/permintaan/baru" className="text-gold underline">pasang permintaan jasa</Link> agar penyedia yang menawar.</div>}
      </div>
      <Link href="/jasa/baru" className="btn-primary mt-6 w-full">+ Tawarkan Jasa</Link>
    </div>
  );
}
