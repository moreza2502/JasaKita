'use client';
import { errMsg } from '@/lib/format';
import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Lightbulb, Search, X } from 'lucide-react';
import { GROUPS, type Cat, type Group } from '@/lib/constants';
import { insert, list } from '@/lib/db';
import { useAuth } from '@/lib/auth';
import { CatIcon } from './Icon';
import { useToast } from './Toast';

// Pohon kategori = daftar bawaan + kategori usulan yang sudah disetujui Admin
export function useTree(): Group[] {
  const [tree, setTree] = useState<Group[]>(GROUPS);
  useEffect(() => {
    list('category_suggestions', { status: 'APPROVED' }).then((rows) => {
      if (!rows.length) return;
      setTree(GROUPS.map((g) => ({ ...g, cats: [...g.cats, ...rows.filter((r) => r.group_id === g.id).map((r): Cat => ({ name: r.category_name, icon: 'sparkles', items: String(r.items || '').split(',').map((x) => x.trim()).filter(Boolean) }))] })));
    }).catch(() => {});
  }, []);
  return tree;
}
// Bidang yang punya minimal satu kategori aktif (bukan sekadar usulan `extra`)
export const hasActiveCats = (g: Group) => g.cats.some((c) => !c.extra);

export const tileCls = 'group relative flex min-h-[112px] flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-card px-2 py-4 text-center shadow-soft transition hover:border-primary/50 hover:bg-primary/[0.03] active:scale-[0.98]';
export function TileBody({ icon, label, sub }: { icon: string; label: string; sub?: string }) {
  return (
    <>
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary/15"><CatIcon name={icon} /></span>
      <span className="text-[13px] font-semibold leading-tight">{label}</span>
      {sub && <span className="text-[11px] text-ink-faint">{sub}</span>}
    </>
  );
}
export function Tile({ icon, label, sub, badge = 0, onClick }: { icon: string; label: string; sub?: string; badge?: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={tileCls}>
      <TileBody icon={icon} label={label} sub={sub} />
      {badge > 0 && <span className="absolute right-2 top-2 grid h-5 min-w-[20px] place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-accent-fg">{badge}</span>}
    </button>
  );
}
function Back({ onClick, path }: { onClick: () => void; path: string }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <button type="button" onClick={onClick} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-card py-1.5 pl-2 pr-3 text-sm font-medium text-ink-muted transition hover:bg-muted hover:text-ink"><ChevronLeft size={16} strokeWidth={1.75} />Kembali</button>
      <p className="min-w-0 flex-1 truncate text-xs text-ink-muted">{path}</p>
    </div>
  );
}

// ---- Pencarian cepat kategori/layanan: langsung ketik "Cuci AC" tanpa klik 3 level ----
interface Hit { g: Group; c: Cat; i?: string }
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function searchTree(tree: Group[], q: string): Hit[] {
  const words = norm(q).split(/[\s,&/()-]+/).filter(Boolean);
  if (!words.length) return [];
  const m = (s: string) => { const h = norm(s); return words.every((w) => h.includes(w)); };
  const cats: Hit[] = []; const items: Hit[] = [];
  tree.forEach((g) => g.cats.forEach((c) => {
    if (m(c.name)) cats.push({ g, c });
    c.items.forEach((i) => { if (m(i) || m(`${c.name} ${i}`)) items.push({ g, c, i }); });
  }));
  return [...items, ...cats].slice(0, 24);
}
function QuickSearch({ tree, q, setQ, placeholder, render }: { tree: Group[]; q: string; setQ: (s: string) => void; placeholder: string; render: (hits: Hit[]) => React.ReactNode }) {
  const hits = useMemo(() => searchTree(tree, q), [tree, q]);
  return (
    <div className="mb-4">
      <div className="relative">
        <Search size={18} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
        <input className="input !pl-10 !pr-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label="Cari kategori atau layanan" />
        {q && <button type="button" aria-label="Hapus pencarian" onClick={() => setQ('')} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-ink-faint hover:bg-card hover:text-ink"><X size={16} strokeWidth={1.75} /></button>}
      </div>
      {q.trim() && (
        <div className="mt-2 overflow-hidden rounded-xl border border-line bg-card shadow-soft">
          {hits.length ? <ul className="max-h-80 divide-y divide-line overflow-y-auto">{render(hits)}</ul>
            : <p className="p-4 text-center text-sm text-ink-muted">Tidak ada kategori/layanan yang cocok dengan “{q}”.</p>}
        </div>
      )}
    </div>
  );
}
function HitRow({ h, onClick, selected }: { h: Hit; onClick: () => void; selected?: boolean }) {
  return (
    <li>
      <button type="button" onClick={onClick} className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-muted ${selected ? 'bg-primary/5' : ''}`}>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><CatIcon name={h.c.icon} size={17} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{h.i || h.c.name}</span>
          <span className="block truncate text-[11px] text-ink-faint">{h.i ? `${h.g.name} › ${h.c.name}` : `Kategori · ${h.g.name} · ${h.c.items.length} layanan`}</span>
        </span>
        {h.i ? (selected !== undefined && <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${selected ? 'border-primary bg-primary text-primary-fg' : 'border-line'}`}>{selected && <Check size={14} strokeWidth={2.5} />}</span>)
          : <ChevronRight size={16} strokeWidth={1.75} className="shrink-0 text-ink-faint" />}
      </button>
    </li>
  );
}

// ---- Pemilih untuk penyedia jasa: boleh pilih banyak layanan (multi) atau satu (single) ----
export function CategoryPicker({ value, onChange, multi = true }: { value: string[]; onChange: (items: string[], cats: string[]) => void; multi?: boolean }) {
  const tree = useTree();
  const [gid, setGid] = useState(''); const [cn, setCn] = useState(''); const [q, setQ] = useState('');
  const group = tree.find((g) => g.id === gid); const cat = group?.cats.find((c) => c.name === cn);
  const catsOf = (items: string[]) => Array.from(new Set(tree.flatMap((g) => g.cats).filter((c) => c.items.some((i) => items.includes(i))).map((c) => c.name)));
  const set = (items: string[]) => onChange(items, catsOf(items));
  const toggle = (i: string) => set(multi ? (value.includes(i) ? value.filter((x) => x !== i) : [...value, i]) : [i]);
  const cnt = (c: Cat) => c.items.filter((i) => value.includes(i)).length;
  const allOn = !!cat && cat.items.every((i) => value.includes(i));

  return (
    <div>
      {value.length > 0 && (
        <div className="mb-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
          <div className="flex items-center justify-between"><p className="text-xs font-medium text-primary">{value.length} layanan dipilih</p>{multi && <button type="button" className="text-xs font-medium text-danger-fg hover:underline" onClick={() => set([])}>Hapus semua</button>}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">{value.map((i) => <button type="button" key={i} className="chip !border-primary/40 !bg-card !text-ink" onClick={() => toggle(i)} aria-label={`Hapus ${i}`}>{i}<X size={12} strokeWidth={2} /></button>)}</div>
        </div>
      )}
      <QuickSearch tree={tree} q={q} setQ={setQ} placeholder="Ketik cepat, mis. “Cuci AC”, “logo”, “pindahan”…"
        render={(hits) => hits.map((h, k) => <HitRow key={k} h={h} selected={h.i ? value.includes(h.i) : undefined} onClick={() => {
          if (h.i) { toggle(h.i); if (!multi) setQ(''); } else { setGid(h.g.id); setCn(h.c.name); setQ(''); }
        }} />)} />
      {!q.trim() && (
        <>
          {!gid && (
            <>
              <p className="mb-2 text-xs text-ink-muted">Atau telusuri: 1. Pilih bidang jasa</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {tree.map((g) => <Tile key={g.id} icon={g.icon} label={g.name} sub={`${g.cats.length} kategori`} badge={g.cats.reduce((a, c) => a + cnt(c), 0)} onClick={() => setGid(g.id)} />)}
              </div>
            </>
          )}
          {group && !cat && (
            <>
              <Back onClick={() => setGid('')} path={group.name} />
              <p className="mb-2 text-xs text-ink-muted">2. Pilih kategori</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {group.cats.map((c) => <Tile key={c.name} icon={c.icon} label={c.name} sub={`${c.items.length} layanan`} badge={cnt(c)} onClick={() => setCn(c.name)} />)}
              </div>
            </>
          )}
          {group && cat && (
            <>
              <Back onClick={() => setCn('')} path={`${group.name} › ${cat.name}`} />
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs text-ink-muted">3. {multi ? 'Centang semua layanan yang kamu tawarkan' : 'Pilih satu layanan'}</p>
                {multi && <button type="button" className="shrink-0 text-xs font-medium text-primary hover:underline" onClick={() => set(allOn ? value.filter((i) => !cat.items.includes(i)) : Array.from(new Set([...value, ...cat.items])))}>{allOn ? 'Hapus semua' : 'Pilih semua'}</button>}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {cat.items.map((i) => (
                  <label key={i} className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-card p-3 transition hover:border-primary/40 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
                    <input type={multi ? 'checkbox' : 'radio'} name="item" className="h-4 w-4 accent-primary" checked={value.includes(i)} onChange={() => toggle(i)} />
                    <span className="text-sm">{i}</span>
                  </label>
                ))}
              </div>
              <button type="button" className="btn-ghost mt-3 w-full" onClick={() => setCn('')}>Selesai, pilih kategori lain</button>
            </>
          )}
        </>
      )}
      <SuggestForm />
    </div>
  );
}

// ---- Penelusuran untuk pencari jasa: mengerucut Bidang > Kategori > Layanan ----
export interface Flt { g?: string; c?: string; i?: string }
export function CategoryBrowse({ value, onChange, groups }: { value: Flt; onChange: (f: Flt) => void; groups?: (g: Group) => boolean }) {
  const tree = useTree();
  const [q, setQ] = useState('');
  const shownTree = groups ? tree.filter(groups) : tree;
  const group = tree.find((g) => g.id === value.g); const cat = group?.cats.find((c) => c.name === value.c);
  const back = () => onChange(value.i ? { g: value.g, c: value.c } : value.c ? { g: value.g } : {});
  return (
    <div>
      <QuickSearch tree={tree} q={q} setQ={setQ} placeholder="Cari kategori/layanan, mis. “Cuci AC”"
        render={(hits) => hits.map((h, k) => <HitRow key={k} h={h} onClick={() => { onChange(h.i ? { g: h.g.id, c: h.c.name, i: h.i } : { g: h.g.id, c: h.c.name }); setQ(''); }} />)} />
      {!q.trim() && (
        <>
          {!group && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{shownTree.map((g) => <Tile key={g.id} icon={g.icon} label={g.name} sub={`${g.cats.length} kategori`} onClick={() => onChange({ g: g.id })} />)}</div>}
          {group && (
            <>
              <Back onClick={back} path={[group.name, cat?.name, value.i].filter(Boolean).join(' › ')} />
              {!cat && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{group.cats.map((c) => <Tile key={c.name} icon={c.icon} label={c.name} sub={`${c.items.length} layanan`} onClick={() => onChange({ g: group.id, c: c.name })} />)}</div>}
              {cat && <div className="flex flex-wrap gap-2">{cat.items.map((i) => <button type="button" key={i} onClick={() => onChange({ g: group.id, c: cat.name, i: value.i === i ? undefined : i })} className={`chip !py-2 text-[13px] transition ${value.i === i ? '!border-primary !bg-primary/10 font-semibold !text-primary' : 'hover:!border-primary/40 hover:!text-ink'}`}>{value.i === i && <Check size={14} strokeWidth={2} />}{i}</button>)}</div>}
            </>
          )}
        </>
      )}
    </div>
  );
}

// ---- Usulan kategori baru (pengguna) / tambah kategori langsung (admin) ----
export function SuggestForm({ asAdmin = false, onDone }: { asAdmin?: boolean; onDone?: () => void }) {
  const { user } = useAuth(); const toast = useToast();
  const [open, setOpen] = useState(asAdmin); const [gid, setGid] = useState('F'); const [name, setName] = useState(''); const [items, setItems] = useState(''); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  if (!user) return null;
  async function send() {
    if (name.trim().length < 4) return setMsg({ ok: false, t: 'Nama kategori minimal 4 karakter.' });
    if (!items.split(',').some((x) => x.trim().length >= 3)) return setMsg({ ok: false, t: 'Isi minimal satu layanan (pisahkan dengan koma).' });
    try {
      await insert('category_suggestions', { user_id: user!.id, group_id: gid, category_name: name.trim(), items: items.trim(), status: asAdmin ? 'APPROVED' : 'PENDING' });
      setMsg(null); toast.success(asAdmin ? 'Kategori ditambahkan dan langsung tampil.' : 'Usulan terkirim ke Admin. Terima kasih!'); setName(''); setItems(''); onDone?.();
      if (!asAdmin) setOpen(false);
    } catch (e) { toast.error(errMsg(e)); }
  }
  return (
    <div className="mt-5 border-t border-line pt-4">
      {!asAdmin && <button type="button" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline" onClick={() => setOpen(!open)}><Lightbulb size={16} strokeWidth={1.75} />Kategori yang kamu cari belum ada? Usulkan ke Admin</button>}
      {open && (
        <div className="card mt-3">
          <label className="label !mt-0">Bidang</label>
          <select className="input" value={gid} onChange={(e) => setGid(e.target.value)}>{GROUPS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          <label className="label">Nama kategori</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Reparasi Drone" />
          <label className="label">Layanan di dalamnya (pisahkan dengan koma)</label><textarea className="input" rows={2} value={items} onChange={(e) => setItems(e.target.value)} placeholder="Servis Drone, Kalibrasi Gimbal" />
          {msg && <p className={`mt-2 text-sm ${msg.ok ? 'text-success-fg' : 'text-danger-fg'}`}>{msg.t}</p>}
          <button type="button" className="btn-primary mt-3 w-full" onClick={send}>{asAdmin ? 'Tambah Kategori' : 'Kirim Usulan'}</button>
        </div>
      )}
    </div>
  );
}
