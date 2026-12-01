'use client';
import { errMsg } from './format';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Page } from './db';

// Catatan: `useQ` lama (membaca window.location.search di useEffect → flicker hidrasi) sudah dihapus.
// Gunakan `useSearchParams()` dari next/navigation, dan bungkus halamannya dengan <Suspense>.

/** Memuat data async dengan status loading/error + reload, tanpa console.error yang tertelan. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[], enabled = true) {
  const [state, setState] = useState<{ data: T | undefined; error: string; loading: boolean }>({ data: undefined, error: '', loading: enabled });
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    if (!enabled) { setState((s) => ({ ...s, loading: false })); return; }
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    fnRef.current()
      .then((data) => { if (alive) setState({ data, error: '', loading: false }); })
      .catch((e) => { if (alive) setState((s) => ({ ...s, error: e?.message || 'Gagal memuat data.', loading: false })); });
    return () => { alive = false; };
  }, [...deps, tick, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((u: T | ((d: T | undefined) => T)) => setState((s) => ({ ...s, data: typeof u === 'function' ? (u as (d: T | undefined) => T)(s.data) : u })), []);
  return { ...state, reload, setData };
}

/** Daftar berhalaman dengan tombol "Muat lebih banyak". Reset otomatis saat deps (filter) berubah. */
export function usePaged<T>(fetchPage: (page: number) => Promise<Page<T>>, deps: unknown[], enabled = true) {
  const [rows, setRows] = useState<T[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fetchPage);
  fnRef.current = fetchPage;
  const token = useRef(0);

  useEffect(() => {
    if (!enabled) { setLoading(false); return; }
    const t = ++token.current;
    setLoading(true); setError(''); setPage(0);
    fnRef.current(0)
      .then((r) => { if (t === token.current) { setRows(r.rows); setHasMore(r.hasMore); } })
      .catch((e) => { if (t === token.current) { setRows([]); setHasMore(false); setError(e?.message || 'Gagal memuat data.'); } })
      .finally(() => { if (t === token.current) setLoading(false); });
  }, [...deps, tick, enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = useCallback(async () => {
    const t = token.current; const next = page + 1;
    setLoadingMore(true); setError('');
    try {
      const r = await fnRef.current(next);
      if (t !== token.current) return;
      setRows((x) => [...x, ...r.rows]); setHasMore(r.hasMore); setPage(next);
    } catch (e) { if (t === token.current) setError(errMsg(e) || 'Gagal memuat data.'); }
    finally { if (t === token.current) setLoadingMore(false); }
  }, [page]);
  const reload = useCallback(() => setTick((x) => x + 1), []);
  return { rows, setRows, hasMore, loading, loadingMore, error, loadMore, reload };
}

/**
 * Auto-save draf form ke localStorage. `key` boleh null sampai siap (mis. user belum dimuat).
 * Draf dipulihkan sekali saat key tersedia, lalu disimpan ulang (debounce) setiap kali `value` berubah.
 */
export function useDraft<T>(key: string | null, value: T, restore: (v: T) => void) {
  const [restored, setRestored] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const ready = useRef<string | null>(null);
  const restoreRef = useRef(restore);
  restoreRef.current = restore;
  const json = JSON.stringify(value);
  const jsonRef = useRef(json);
  jsonRef.current = json;
  const baseline = useRef<string | null>(null); // isi form kosong awal: tidak perlu disimpan sebagai draf

  useEffect(() => {
    if (!key || ready.current === key) return;
    baseline.current = jsonRef.current;
    try {
      const raw = localStorage.getItem(key);
      if (raw) { const d = JSON.parse(raw); restoreRef.current(d.v as T); setRestored(true); setSavedAt(d.t || null); }
    } catch { /* draf rusak: abaikan */ }
    ready.current = key;
  }, [key]);

  useEffect(() => {
    if (!key || ready.current !== key || json === baseline.current) return;
    const h = setTimeout(() => {
      try { const t = Date.now(); localStorage.setItem(key, JSON.stringify({ v: JSON.parse(json), t })); setSavedAt(t); } catch { /* penyimpanan penuh/terblokir */ }
    }, 600);
    return () => clearTimeout(h);
  }, [key, json]);

  const clear = useCallback(() => { if (key) try { localStorage.removeItem(key); } catch {} setRestored(false); setSavedAt(null); }, [key]);
  return { restored, savedAt, clear };
}
