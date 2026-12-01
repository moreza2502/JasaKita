'use client';
import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ClipboardList, Plus, RotateCcw, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { aiCatalog, profilesByIds, queryServices, servicesByIds, type ProfileMap, type ServiceQuery } from '@/lib/db';
import { PM_LABEL, errMsg } from '@/lib/format';
import { avgRating } from '@/lib/trust';
import { usePaged } from '@/lib/hooks';
import { aiFetch } from '@/lib/aiclient';
import type { MatchResult } from '@/lib/aiSchemas';
import type { Service } from '@/lib/types';
import type { Cat, Group } from '@/lib/constants';
import ProviderCard from '@/components/ProviderCard';
import LocationPicker, { type Loc } from '@/components/LocationPicker';
import { CategoryBrowse, type Flt, Tile, useTree } from '@/components/CategoryPicker';
import { ErrorState, LoadMore, SkeletonGrid } from '@/components/Skeleton';

const MODE_TXT: Record<string, string> = { ONSITE: 'On-Site', REMOTE: 'Remote / Online' };
const TIER_TXT: Record<string, string> = { HOURLY: 'Per Jam', DAILY: 'Harian', PROJECT: 'Per Proyek' };

// useSearchParams() wajib dibungkus Suspense agar halaman tetap bisa di-prerender tanpa flicker hidrasi
export default function CariPage() {
  return <Suspense fallback={<div className="pt-6"><SkeletonGrid n={4} variant="provider" className="grid gap-3 md:grid-cols-2" /></div>}><Cari /></Suspense>;
}

function Cari() {
  const tree = useTree();
  const sp = useSearchParams();
  const gQ = sp.get('g') || ''; const cQ = sp.get('c') || ''; const aiQ = sp.get('ai') || '';
  const [pm, setPm] = useState<ProfileMap>({});
  const [q, setQ] = useState(''); const [qd, setQd] = useState(''); const [flt, setFlt] = useState<Flt>(() => (gQ ? { g: gQ, c: cQ || undefined } : {}));
  const [mode, setMode] = useState(''); const [tier, setTier] = useState('');
  const [loc, setLoc] = useState<Loc>({ province: '', city: '', district: '' }); const [showF, setShowF] = useState(false);
  const [ai, setAi] = useState(''); const [aiBusy, setAiBusy] = useState(false); const [aiRes, setAiRes] = useState<MatchResult | null>(null); const [aiErr, setAiErr] = useState('');
  const [ranked, setRanked] = useState<Service[]>([]);
  useEffect(() => { if (gQ) setFlt({ g: gQ, c: cQ || undefined }); }, [gQ, cQ]);
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 350); return () => clearTimeout(t); }, [q]); // debounce kata kunci

  // Filter dasar dijalankan di database (bukan menarik seluruh tabel lalu memfilter di memori)
  const query = useMemo<ServiceQuery>(() => ({
    item: flt.i,
    categories: flt.c ? [flt.c] : flt.g ? tree.find((g) => g.id === flt.g)?.cats.map((c) => c.name) : undefined,
    mode: mode as ServiceQuery['mode'], tier: tier as ServiceQuery['tier'],
    province: loc.province, city: loc.city, district: loc.district.trim(), q: qd,
  }), [flt, tree, mode, tier, loc, qd]);
  const addProfiles = async (rows: Service[]) => { const m = await profilesByIds(rows.map((s) => s.provider_id)); setPm((x) => ({ ...x, ...m })); };
  const list = usePaged(async (page) => { const r = await queryServices(query, page); await addProfiles(r.rows); return r; }, [JSON.stringify(query)]);
  const live = (s: Service) => pm[s.provider_id]?.status !== 'SUSPENDED';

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
  const shown = (aiOnly ? ranked : [...list.rows].sort((a, b) => rank(a.id) - rank(b.id))).filter(live);
  const openCat = flt.c ? aiCats.find((x) => x.c.name === flt.c)?.c : undefined;

  // Chip filter aktif yang bisa dihapus satu per satu
  const groupName = flt.g ? tree.find((g) => g.id === flt.g)?.name : '';
  const pills: { key: string; label: string; clear: () => void }[] = [];
  if (flt.g && !flt.c) pills.push({ key: 'g', label: `Bidang: ${groupName || flt.g}`, clear: () => setFlt({}) });
  if (flt.c) pills.push({ key: 'c', label: `Kategori: ${flt.c}`, clear: () => setFlt(flt.i ? {} : { g: flt.g }) });
  if (flt.i) pills.push({ key: 'i', label: `Layanan: ${flt.i}`, clear: () => setFlt({ g: flt.g, c: flt.c }) });
  if (q.trim()) pills.push({ key: 'q', label: `“${q.trim()}”`, clear: () => setQ('') });
  if (mode) pills.push({ key: 'm', label: MODE_TXT[mode], clear: () => setMode('') });
  if (tier) pills.push({ key: 't', label: TIER_TXT[tier], clear: () => setTier('') });
  if (loc.district) pills.push({ key: 'ld', label: `Kec. ${loc.district}`, clear: () => setLoc({ ...loc, district: '' }) });
  if (loc.city) pills.push({ key: 'lc', label: loc.city, clear: () => setLoc({ ...loc, city: '', district: '' }) });
  if (loc.province) pills.push({ key: 'lp', label: loc.province, clear: () => setLoc({ province: '', city: '', district: '' }) });
  const extraCount = [mode, tier, loc.province].filter(Boolean).length;
  const resetAll = () => { setFlt({}); setQ(''); setMode(''); setTier(''); setLoc({ province: '', city: '', district: '' }); setAiRes(null); setRanked([]); };

  async function askAi() {
    setAiErr(''); setAiRes(null); setRanked([]); setAiBusy(true);
    try {
      // Katalog ringkas (kolom seperlunya) + profil penyedia yang ada di katalog saja
      const cat = await aiCatalog();
      const m = await profilesByIds(cat.map((s) => s.provider_id)); setPm((x) => ({ ...x, ...m }));
      const compact = cat.filter((s) => m[s.provider_id]?.status !== 'SUSPENDED').map(({ provider_id, ...s }) => ({ ...s, provider: m[provider_id]?.full_name, rating: m[provider_id] ? Number(avgRating(m[provider_id]).toFixed(1)) : 0 }));
      const j = await aiFetch<MatchResult>('/api/ai/match', { query: ai, services: compact });
      const ids = j.ranked_ids;
      const svcs = await servicesByIds(ids);
      setRanked(ids.map((id) => svcs.find((s) => s.id === id)).filter(Boolean) as Service[]);
      setAiRes(j);
    } catch (e) { setAiErr(errMsg(e)); } finally { setAiBusy(false); }
  }

  return (
    <div className="pt-6">
      <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Cari Jasa</h1>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <div className="order-2 min-w-0 lg:order-1">
      {aiRes ? (
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-bold">Kategori yang cocok</h2>
            <button className="link shrink-0 text-xs" onClick={() => { setAiRes(null); setFlt({}); }}>Tampilkan semua kategori</button>
          </div>
          {aiCats.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {(flt.c ? aiCats.filter((x) => x.c.name === flt.c) : aiCats).map(({ g, c }) => (
                <Tile key={c.name} icon={c.icon} label={c.name} sub={`${c.items.length} layanan`} onClick={() => setFlt(flt.c === c.name ? {} : { g: g.id, c: c.name })} />
              ))}
            </div>
          ) : <p className="text-sm text-ink-muted">AI belum menemukan kategori yang pas. Coba ceritakan dengan kata lain, atau <button className="link" onClick={() => { setAiRes(null); setFlt({}); }}>pilih kategori sendiri</button>.</p>}
          {openCat && (
            <div className="mt-4">
              <p className="mb-2 text-xs text-ink-muted">Pilih layanan yang kamu butuhkan:</p>
              <div className="flex flex-wrap gap-2">
                {openCat.items.map((i) => {
                  const sug = (aiRes.items || []).includes(i);
                  return (
                    <button type="button" key={i} onClick={() => setFlt({ ...flt, i: flt.i === i ? undefined : i })}
                      className={`chip !py-2 text-[13px] ${flt.i === i ? '!border-primary !bg-primary/10 font-semibold !text-primary' : sug ? '!border-accent/50 !text-ink' : ''}`}>{i}{sug && flt.i !== i && <Sparkles size={12} strokeWidth={1.75} className="text-accent-ink" />}</button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <h2 className="mb-3 font-bold">Pilih kategori</h2>
          <CategoryBrowse value={flt} onChange={setFlt} />
        </>
      )}
      </div>

      <div className={`card order-1 lg:order-2 lg:sticky lg:top-24 ${aiQ ? '!border-primary/60 ring-4 ring-primary/10' : ''}`}>
        <p className="flex items-center gap-2 text-sm font-semibold"><span className="grid h-7 w-7 place-items-center rounded-lg bg-accent/15 text-accent-ink"><Sparkles size={16} strokeWidth={1.75} /></span>Cari Jasa dengan AI</p>
        <textarea className="input mt-3" rows={3} value={ai} onChange={(e) => setAi(e.target.value)} placeholder="Contoh: kipas angin saya mati, rumah di Depok" />
        <button className="btn-primary mt-2 w-full" disabled={aiBusy || ai.trim().length < 4} onClick={askAi}>{aiBusy ? 'AI sedang mencari…' : 'Tanya AI'}</button>
        {aiErr && <p className="mt-2 text-sm text-danger-fg">{aiErr}</p>}
        {aiRes && (
          <div className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
            <p>{aiRes.summary}</p>
            <p><span className="text-ink-muted">Model harga disarankan:</span> <b className="text-primary">{PM_LABEL[aiRes.pricing_model] || aiRes.pricing_model}</b>. {aiRes.pricing_reason}</p>
            <p><span className="text-ink-muted">Saran garansi:</span> {aiRes.warranty_advice}</p>
          </div>
        )}
      </div>
      </div>

      <div className="mt-6 flex gap-2">
        <input className="input" placeholder="Atau ketik kata kunci: atap bocor, cuci AC, website…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Kata kunci" />
        <button className={`btn-ghost relative shrink-0 ${showF ? '!border-primary !text-primary' : ''}`} onClick={() => setShowF(!showF)} aria-expanded={showF}>
          <SlidersHorizontal size={16} strokeWidth={1.75} /><span className="hidden sm:inline">Filter</span>
          {extraCount > 0 && <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-fg">{extraCount}</span>}
        </button>
      </div>
      {showF && (
        <div className="card mt-3 grid gap-x-4 md:grid-cols-3">
          <div><label className="label md:!mt-0">Mode layanan</label>
          <select className="input" value={mode} onChange={(e) => setMode(e.target.value)}><option value="">Semua</option><option value="ONSITE">On-Site (datang ke lokasi)</option><option value="REMOTE">Remote / Online</option></select></div>
          <div><label className="label md:!mt-0">Model harga</label>
          <select className="input" value={tier} onChange={(e) => setTier(e.target.value)}><option value="">Semua</option><option value="HOURLY">Per Jam</option><option value="DAILY">Harian</option><option value="PROJECT">Per Proyek</option></select></div>
          <div><label className="label md:!mt-0">Lokasi (untuk layanan On-Site)</label>
          <LocationPicker any value={loc} onChange={setLoc} /></div>
        </div>
      )}
      {pills.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {pills.map((p) => (
            <button key={p.key} type="button" onClick={p.clear} aria-label={`Hapus filter ${p.label}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 py-1 pl-3 pr-2 text-xs font-medium text-primary transition hover:bg-primary/15">
              {p.label}<X size={13} strokeWidth={2} />
            </button>
          ))}
          <button type="button" onClick={resetAll} className="inline-flex items-center gap-1 px-1 text-xs font-medium text-ink-muted hover:text-danger-fg"><RotateCcw size={13} strokeWidth={1.75} />Reset semua filter</button>
        </div>
      )}

      <h2 className="mt-6 text-lg font-bold">{aiOnly ? 'Penyedia yang paling cocok' : flt.i ? `Penyedia: ${flt.i}` : 'Daftar penyedia jasa'}</h2>
      <p className="mt-1 text-xs text-ink-faint">{list.loading && !aiOnly ? 'Mencari…' : `${shown.length}${!aiOnly && list.hasMore ? '+' : ''} penyedia ditampilkan`} · ketuk harga untuk langsung memilih Per Jam / Per Hari / Paket</p>
      {!aiOnly && list.error ? <ErrorState message={list.error} onRetry={list.reload} className="mt-3" />
        : !aiOnly && list.loading ? <SkeletonGrid n={4} variant="provider" className="mt-3 grid gap-3 md:grid-cols-2" />
        : (
          <>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {shown.map((s) => <ProviderCard key={s.id} s={s} p={pm[s.provider_id]} />)}
            </div>
            {!aiOnly && <LoadMore hasMore={list.hasMore} loading={list.loadingMore} onClick={list.loadMore} />}
            {!shown.length && (
              <div className="card mt-3 flex flex-col items-center gap-2 py-8 text-center text-sm text-ink-muted">
                <ClipboardList size={28} strokeWidth={1.5} className="text-ink-faint" />
                <p>Belum ada penyedia yang cocok. Coba ubah filter atau <Link href="/permintaan/baru" className="link">pasang permintaan jasa</Link> agar penyedia yang menawar.</p>
                {pills.length > 0 && <button className="btn-ghost mt-2 !py-2" onClick={resetAll}><RotateCcw size={14} strokeWidth={1.75} />Reset semua filter</button>}
              </div>
            )}
          </>
        )}
      <Link href="/jasa/baru" className="btn-ghost mt-6 w-full md:hidden"><Plus size={16} strokeWidth={2} />Tawarkan Jasa</Link>
    </div>
  );
}
