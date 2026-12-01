'use client';
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CircleCheck, CircleX, Info, X } from 'lucide-react';

type Kind = 'success' | 'error' | 'info';
interface T { id: number; kind: Kind; text: string }
interface Api { success: (t: string) => void; error: (t: string) => void; info: (t: string) => void }
const Ctx = createContext<Api | null>(null);

export function useToast(): Api {
  const c = useContext(Ctx);
  if (!c) throw new Error('useToast harus dipakai di dalam <ToastProvider>');
  return c;
}

const STYLE: Record<Kind, string> = {
  success: 'border-success-line bg-success-bg text-success-fg',
  error: 'border-danger-line bg-danger-bg text-danger-fg',
  info: 'border-line bg-card text-ink',
};
const ICON = { success: CircleCheck, error: CircleX, info: Info };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const seq = useRef(0);
  const dismiss = useCallback((id: number) => setItems((x) => x.filter((t) => t.id !== id)), []);
  const push = useCallback((kind: Kind, text: string) => {
    if (!text) return;
    const id = ++seq.current;
    setItems((x) => [...x.filter((t) => t.text !== text).slice(-2), { id, kind, text }]); // maks. 3 toast, tanpa duplikat
    setTimeout(() => dismiss(id), kind === 'error' ? 6500 : 4000);
  }, [dismiss]);
  const api = useMemo<Api>(() => ({ success: (t) => push('success', t), error: (t) => push('error', t), info: (t) => push('info', t) }), [push]);
  return (
    <Ctx.Provider value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-3 md:bottom-6">
        {items.map((t) => {
          const I = ICON[t.kind];
          return (
            <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className={`pointer-events-auto flex w-full max-w-md items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm shadow-lg animate-[toast-in_.18s_ease-out] ${STYLE[t.kind]}`}>
              <I size={18} strokeWidth={1.75} className="mt-px shrink-0" />
              <p className="min-w-0 flex-1 leading-snug">{t.text}</p>
              <button type="button" aria-label="Tutup notifikasi" onClick={() => dismiss(t.id)} className="-m-1 shrink-0 rounded-md p-1 opacity-70 hover:opacity-100"><X size={16} strokeWidth={1.75} /></button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
