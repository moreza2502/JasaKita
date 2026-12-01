'use client';
import { errMsg } from '@/lib/format';
import { useState } from 'react';
import Link from 'next/link';
import { Flag } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { insert } from '@/lib/db';
import { useToast } from './Toast';

export default function ReportButton({ targetId }: { targetId: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('Penipuan');
  const [ev, setEv] = useState('');
  const toast = useToast(); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (user?.id === targetId) return null;
  async function send() {
    setErr('');
    if (ev.trim().length < 15) { setErr('Tulis catatan bukti minimal 15 karakter.'); return; }
    setBusy(true);
    try {
      await insert('reports', { reporter_id: user!.id, target_id: targetId, reason, evidence: ev.trim(), status: 'PENDING' });
      toast.success('Laporan terkirim. Tim admin akan meninjau. Terima kasih sudah menjaga komunitas.'); setOpen(false); setEv('');
    } catch (e) { toast.error(errMsg(e).includes('duplicate') ? 'Kamu sudah melaporkan akun ini.' : errMsg(e)); } finally { setBusy(false); }
  }
  const cls = 'inline-flex items-center gap-1.5 text-xs font-medium text-danger-fg hover:underline underline-offset-4';
  return (
    <div className="mt-6 border-t border-line pt-4">
      {!user ? <Link href="/masuk" className={cls}><Flag size={14} strokeWidth={1.75} />Masuk untuk melaporkan akun</Link>
        : <button className={cls} onClick={() => setOpen(!open)}><Flag size={14} strokeWidth={1.75} />Laporkan Akun / Penipuan</button>}
      {open && (
        <div className="card mt-2">
          <label className="label !mt-0">Alasan</label>
          <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
            {['Penipuan', 'Identitas / foto palsu', 'Tidak sesuai kesepakatan', 'Spam / promosi', 'Lainnya'].map((r) => <option key={r}>{r}</option>)}
          </select>
          <label className="label">Catatan bukti *</label>
          <textarea className="input" rows={3} value={ev} onChange={(e) => setEv(e.target.value)} placeholder="Ceritakan kejadian, sebut bukti chat / transfer yang kamu punya." />
          {err && <p className="mt-2 text-xs text-danger-fg">{err}</p>}
          <button className="btn-danger mt-3 w-full" disabled={busy} onClick={send}>Kirim Laporan</button>
        </div>
      )}
    </div>
  );
}
