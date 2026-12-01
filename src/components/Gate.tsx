'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SkeletonDetail } from './Skeleton';
import { Check, Circle, TriangleAlert } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { completeness } from '@/lib/trust';

export function useGate() {
  const { profile, contactEmail } = useAuth();
  const c = profile ? completeness(profile, contactEmail) : null;
  return { ok: !!c && c.canPublish, c };
}
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <SkeletonDetail />;
  if (!user) return (
    <div className="card mx-auto mt-6 max-w-md text-center">
      <p className="font-semibold">Masuk dulu untuk melanjutkan</p>
      <p className="mt-1 text-sm text-ink-muted">Kamu bisa masuk dengan Google atau email.</p>
      <Link href={`/masuk?next=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/')}`} className="btn-primary mt-4">Masuk / Daftar</Link>
    </div>
  );
  return <>{children}</>;
}
// Tautan ke Profil yang membawa alamat form ini, supaya pengguna bisa langsung kembali setelah melengkapi data
function useProfileHref() {
  const path = usePathname() || '/';
  return `/profil?next=${encodeURIComponent(path)}`;
}
// Kotak peringatan tepat di atas tombol simpan: menjelaskan MENGAPA data belum bisa disimpan
export function GateNotice() {
  const { c } = useGate(); const href = useProfileHref();
  if (!c || c.canPublish) return null;
  return (
    <div className="alert-warn mt-4">
      <p className="flex items-start gap-2 font-semibold"><TriangleAlert size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />Data profilmu belum lengkap, jadi data ini belum bisa disimpan.</p>
      <p className="mt-1 text-xs opacity-90">Yang masih kurang:</p>
      <ul className="mt-1 list-disc pl-5">
        {c.missing.map((m) => <li key={m.key}>{m.label}</li>)}
        {c.missing.length === 0 && <li>Skor profil {c.pct}% (minimal 80%): tambahkan nama & bio atau link sosial media.</li>}
      </ul>
      <Link href={href} className="btn-primary mt-3 w-full">Lengkapi di Profil</Link>
    </div>
  );
}
// Status prasyarat di PALING ATAS form, agar pengguna tidak mengisi form panjang lalu gagal saat submit
export function GateBanner({ draft = false }: { draft?: boolean }) {
  const { c } = useGate(); const href = useProfileHref();
  if (!c || c.canPublish) return null;
  return (
    <div className="card mt-4 !border-warn-line">
      <p className="flex items-center gap-2 font-semibold text-warn-fg"><TriangleAlert size={16} strokeWidth={1.75} />Lengkapi data wajib dulu ({c.pct}% / minimal 80%)</p>
      <p className="mt-1 text-xs text-ink-muted">Demi keamanan, hanya akun dengan foto, WhatsApp terkonfirmasi, alamat domisili, dan email yang bisa menerbitkan jasa, mengirim penawaran, memasang permintaan, atau membuat kesepakatan.</p>
      <ul className="mt-2 space-y-1 text-xs">{c.items.map((i) => <li key={i.key} className={`flex items-center gap-1.5 ${i.ok ? 'text-success-fg' : i.req ? 'text-danger-fg' : 'text-ink-muted'}`}>{i.ok ? <Check size={14} strokeWidth={2} /> : <Circle size={12} strokeWidth={1.75} />} {i.label}{i.req && !i.ok ? ' (wajib)' : ''}</li>)}</ul>
      {draft && <p className="mt-2 text-xs text-ink-muted">Kamu tetap bisa mengisi form di bawah: isianmu <b className="font-semibold text-ink">tersimpan otomatis sebagai draf</b> dan akan dipulihkan saat kamu kembali dari Profil.</p>}
      <Link href={href} className="btn-primary mt-3">Lengkapi Profil</Link>
    </div>
  );
}
