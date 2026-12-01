'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { TriangleAlert, CircleHelp } from 'lucide-react';

export interface ConfirmOpts { title: string; message?: React.ReactNode; confirmLabel?: string; cancelLabel?: string; tone?: 'primary' | 'danger' }
type Fn = (o: ConfirmOpts) => Promise<boolean>;
const Ctx = createContext<Fn | null>(null);

/** Dialog konfirmasi yang ramah (pengganti window.confirm). Pakai: `if (await confirm({...})) ...` */
export function useConfirm(): Fn {
  const c = useContext(Ctx);
  if (!c) throw new Error('useConfirm harus dipakai di dalam <ConfirmProvider>');
  return c;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOpts | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const confirm = useCallback<Fn>((o) => new Promise<boolean>((res) => {
    resolver.current?.(false);
    resolver.current = res;
    lastFocus.current = document.activeElement as HTMLElement;
    setOpts(o);
  }), []);
  const close = useCallback((v: boolean) => {
    resolver.current?.(v); resolver.current = null; setOpts(null);
    lastFocus.current?.focus?.();
  }, []);

  useEffect(() => {
    if (!opts) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [opts, close]);

  const danger = opts?.tone === 'danger';
  const Icon = danger ? TriangleAlert : CircleHelp;
  return (
    <Ctx.Provider value={confirm}>
      {children}
      {opts && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center p-3 sm:items-center" role="presentation">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px] animate-[fade-in_.15s_ease-out]" onClick={() => close(false)} />
          <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-desc"
            className="relative w-full max-w-sm rounded-2xl border border-line bg-card p-5 shadow-2xl animate-[toast-in_.18s_ease-out]">
            <div className="flex items-start gap-3">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${danger ? 'bg-danger-bg text-danger-fg' : 'bg-primary/10 text-primary'}`}><Icon size={20} strokeWidth={1.75} /></span>
              <div className="min-w-0 pt-1">
                <h2 id="confirm-title" className="font-bold leading-snug">{opts.title}</h2>
                {opts.message && <div id="confirm-desc" className="mt-1.5 text-sm leading-relaxed text-ink-muted">{opts.message}</div>}
              </div>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn-ghost sm:min-w-[96px]" onClick={() => close(false)}>{opts.cancelLabel || 'Batal'}</button>
              <button type="button" ref={okRef} className={`${danger ? 'btn bg-danger-fg text-card hover:brightness-110' : 'btn-primary'} sm:min-w-[96px]`} onClick={() => close(true)}>{opts.confirmLabel || 'Ya, lanjutkan'}</button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
