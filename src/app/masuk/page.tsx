'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { isDemo } from '@/lib/supabase';
import { SkeletonDetail } from '@/components/Skeleton';
import { FlaskConical } from 'lucide-react';

export default function MasukPage() {
  return <Suspense fallback={<SkeletonDetail />}><Masuk /></Suspense>;
}

function Masuk() {
  const { signIn, signUp, google, user } = useAuth();
  const router = useRouter();
  const sp = useSearchParams(); const mode0 = sp.get('mode') || ''; const next = sp.get('next') || '';
  const [mode, setMode] = useState<'masuk' | 'daftar'>(mode0 === 'daftar' ? 'daftar' : 'masuk');
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState(''); const [info, setInfo] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (mode0 === 'daftar') setMode('daftar'); }, [mode0]);
  // Hanya izinkan redirect internal (cegah open redirect seperti //evil.com)
  useEffect(() => { if (user) router.replace(next.startsWith('/') && !next.startsWith('//') ? next : '/'); }, [user, next, router]);

  async function submit() {
    setErr(''); setInfo(''); setBusy(true);
    if (mode === 'daftar' && name.trim().length < 3) { setErr('Isi nama lengkap.'); setBusy(false); return; }
    const r = mode === 'masuk' ? await signIn(email, pw) : await signUp(name.trim(), email, pw);
    if (r.error) setErr(r.error); if (r.info) setInfo(r.info); setBusy(false);
  }
  async function g() { const r = await google(); if (r.error) setErr(r.error); }
  const demo = (e: string, p: string) => { setMode('masuk'); setEmail(e); setPw(p); };

  return (
    <div className="mx-auto max-w-md pt-8">
      <h1 className="text-2xl font-extrabold tracking-tight">{mode === 'masuk' ? 'Masuk ke JasaKita' : 'Daftar gratis'}</h1>
      <p className="mt-1 text-sm text-ink-muted">Satu akun bisa mencari jasa sekaligus menawarkan jasa.</p>
      <button className="btn-ghost mt-5 w-full" onClick={g}><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.43.34-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>Lanjutkan dengan Google</button>
      <div className="my-4 flex items-center gap-3 text-xs text-ink-faint"><span className="h-px flex-1 bg-line" />atau email<span className="h-px flex-1 bg-line" /></div>
      {mode === 'daftar' && <><label className="label !mt-0">Nama lengkap</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Sesuai identitas aslimu" /></>}
      <label className="label">Email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" />
      <label className="label">Kata sandi</label><input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Minimal 6 karakter" onKeyDown={(e) => e.key === 'Enter' && submit()} />
      {err && <p className="alert-danger mt-3">{err}</p>}{info && <p className="alert-success mt-3">{info}</p>}
      <button className="btn-primary mt-5 w-full" disabled={busy} onClick={submit}>{busy ? 'Memproses…' : mode === 'masuk' ? 'Masuk' : 'Daftar'}</button>
      <button className="mt-4 w-full text-center text-sm font-medium text-primary hover:underline" onClick={() => { setMode(mode === 'masuk' ? 'daftar' : 'masuk'); setErr(''); }}>
        {mode === 'masuk' ? 'Belum punya akun? Daftar gratis' : 'Sudah punya akun? Masuk'}
      </button>
      {isDemo && (
        <div className="card mt-6">
          <p className="flex items-center gap-2 text-sm font-semibold"><FlaskConical size={16} strokeWidth={1.75} className="text-accent-ink" />Akun demo (ketuk untuk mengisi)</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <button className="chip" onClick={() => demo('demo@jasakita.id', 'demo1234')}>Pembeli · profil 60%</button>
            <button className="chip" onClick={() => demo('budi@jasakita.id', 'demo1234')}>Penyedia · profil 100%</button>
            <button className="chip" onClick={() => demo('admin@jasakita.id', 'admin1234')}>Admin</button>
          </div>
        </div>
      )}
    </div>
  );
}
