'use client';
import { Save, Trash2, History } from 'lucide-react';

/** Indikator auto-save draf form */
export default function DraftStatus({ enabled, restored, savedAt, onClear }: { enabled: boolean; restored: boolean; savedAt: number | null; onClear: () => void }) {
  if (!enabled) return null;
  const time = savedAt ? new Date(savedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '';
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
      {restored ? <span className="inline-flex items-center gap-1.5 text-primary"><History size={14} strokeWidth={1.75} />Draf sebelumnya dipulihkan</span>
        : <span className="inline-flex items-center gap-1.5"><Save size={14} strokeWidth={1.75} />Isian tersimpan otomatis sebagai draf di perangkat ini</span>}
      {time && <span className="text-ink-faint">· disimpan {time}</span>}
      {savedAt && <button type="button" onClick={onClear} className="ml-auto inline-flex items-center gap-1 font-medium text-ink-muted hover:text-danger-fg"><Trash2 size={13} strokeWidth={1.75} />Hapus draf</button>}
    </div>
  );
}
