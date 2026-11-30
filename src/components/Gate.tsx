'use client';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';
import { completeness } from '@/lib/trust';

export function useGate() {
  const { profile, contactEmail } = useAuth();
  const c = profile ? completeness(profile, contactEmail) : null;
  return { ok: !!c && c.canPublish, c };
}
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="py-10 text-center text-white/60">Memuat…</p>;
  if (!user) return (
    <div className="card mt-6 text-center">
      <p className="font-semibold">Masuk dulu untuk melanjutkan</p>
      <p className="mt-1 text-sm text-white/60">Kamu bisa masuk dengan Google atau email.</p>
      <Link href={`/masuk?next=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/')}`} className="btn-primary mt-4">Masuk / Daftar</Link>
    </div>
  );
  return <>{children}</>;
}
// Kotak peringatan tepat di atas tombol simpan: menjelaskan MENGAPA data belum bisa disimpan
export function GateNotice() {
  const { c } = useGate();
  if (!c || c.canPublish) return null;
  return (
    <div className="mt-4 rounded-xl border border-amber-500/60 bg-amber-500/10 p-3 text-sm">
      <p className="font-semibold text-amber-300">Data profilmu belum lengkap, jadi data ini belum bisa disimpan.</p>
      <p className="mt-1 text-xs text-amber-100/80">Yang masih kurang:</p>
      <ul className="mt-1 list-disc pl-5 text-amber-100">
        {c.missing.map((m) => <li key={m.key}>{m.label}</li>)}
        {c.missing.length === 0 && <li>Skor profil {c.pct}% (minimal 80%): tambahkan nama & bio atau link sosial media.</li>}
      </ul>
      <Link href="/profil" className="btn-primary mt-3 w-full">Lengkapi di Profil</Link>
    </div>
  );
}
export function GateBanner() {
  const { c } = useGate();
  if (!c || c.canPublish) return null;
  return (
    <div className="card mt-4 border-amber-500/50">
      <p className="font-semibold text-amber-300">Lengkapi data wajib dulu ({c.pct}% / minimal 80%)</p>
      <p className="mt-1 text-xs text-white/70">Demi keamanan, hanya akun dengan foto, WhatsApp terkonfirmasi, alamat domisili, dan email yang bisa menerbitkan jasa, mengirim penawaran, memasang permintaan, atau membuat kesepakatan.</p>
      <ul className="mt-2 space-y-0.5 text-xs">{c.items.map((i) => <li key={i.key} className={i.ok ? 'text-emerald-300' : i.req ? 'text-red-300' : 'text-white/60'}>{i.ok ? '✓' : '○'} {i.label}{i.req && !i.ok ? ' (wajib)' : ''}</li>)}</ul>
      <Link href="/profil" className="btn-primary mt-3">Lengkapi Profil</Link>
    </div>
  );
}
