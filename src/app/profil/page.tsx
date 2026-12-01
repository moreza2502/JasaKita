'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Camera, Loader2, Check, Circle, LogOut, MessageCircle, Palette, Pencil, Plus, TriangleAlert } from 'lucide-react';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/Confirm';
import { SkeletonDetail } from '@/components/Skeleton';
import { ThemeSegmented } from '@/components/ThemeToggle';
import { useAuth } from '@/lib/auth';
import { list, patch, resetDemo, upsertContact, waConfirmVerification, waStartVerification } from '@/lib/db';
import { uploadAvatar } from '@/lib/image';
import { APP_VERSION } from '@/lib/constants';
import { isDemo } from '@/lib/supabase';
import { avgRating, ageDays, completeness, trustScore } from '@/lib/trust';
import { errMsg, friendlyError, rp, tiers, waLink, warrantyLabel } from '@/lib/format';
import type { Service } from '@/lib/types';
import { Avatar, NewBadge, TrustBadge } from '@/components/Badges';
import { RequireAuth } from '@/components/Gate';
import LocationPicker, { type Loc } from '@/components/LocationPicker';

const Req = () => <span className="badge-danger ml-1.5 !px-1.5 !py-0 !text-[10px]">Wajib</span>;

export default function ProfilPage() {
  return <Suspense fallback={<SkeletonDetail />}><Profil /></Suspense>;
}

function Profil() {
  const { user, profile, whatsapp, contactEmail, loadError, refresh, signOut } = useAuth();
  const [f, setF] = useState({ full_name: '', bio: '', social_url: '', wa: '', email: '' }); const [loc, setLoc] = useState<Loc>({ province: '', city: '', district: '' });
  const toast = useToast(); const confirm = useConfirm();
  const nextRaw = useSearchParams().get('next') || ''; const next = nextRaw.startsWith('/') && !nextRaw.startsWith('//') ? nextRaw : '';
  // Verifikasi WA: kode dibuat & di-hash di server (RPC wa_start_verification), bukan di klien
  const [code, setCode] = useState(''); const [codeInput, setCodeInput] = useState(''); const [waBusy, setWaBusy] = useState(false);
  const [busy, setBusy] = useState(false); const [mine, setMine] = useState<Service[]>([]);

  useEffect(() => {
    if (!profile) return;
    setF({ full_name: profile.full_name, bio: profile.bio, social_url: profile.social_url, wa: whatsapp, email: contactEmail || user?.email || '' });
    setLoc({ province: profile.province, city: profile.city, district: profile.district });
  }, [profile?.id, whatsapp, contactEmail]); // eslint-disable-line
  useEffect(() => { if (user) list('services', { provider_id: user.id }).then(setMine).catch(() => {}); }, [user]);

  return (
    <RequireAuth>
      {!user || !profile ? (
        <div className="card mx-auto mt-6 max-w-md text-center">
          <p className="font-semibold">Profil belum bisa dimuat</p>
          <p className="mt-1 text-sm text-ink-muted">Biasanya karena koneksi lambat atau database belum diperbarui. Coba lagi, atau keluar lalu masuk kembali.</p>
          {loadError && <p className="mt-3 break-words rounded-lg bg-danger-bg p-2 text-left text-xs text-danger-fg">Detail: {loadError}{/permission denied/i.test(loadError) ? ' → jalankan supabase/fix-grants.sql di Supabase SQL Editor.' : ''}</p>}
          <div className="mt-4 flex gap-2"><button className="btn-primary flex-1" onClick={() => refresh()}>Coba Lagi</button><button className="btn-ghost flex-1" onClick={signOut}>Keluar</button></div>
        </div>
      ) : (() => {
        const clean = (v: string) => v.replace(/\D/g, '');
        const waChanged = clean(f.wa) !== clean(whatsapp);
        const waOk = profile.wa_verified && !waChanged;
        const preview = { ...profile, full_name: f.full_name, bio: f.bio, social_url: f.social_url, province: loc.province, city: loc.city, district: loc.district, wa_verified: waOk };
        const c = completeness(preview, f.email);

        async function save() {
          setBusy(true);
          try {
            if (f.wa && !/^(\+?62|0)8\d{7,12}$/.test(f.wa.replace(/[\s-]/g, ''))) throw new Error('Format nomor WhatsApp tidak valid (contoh: 0812xxxxxxx).');
            if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) throw new Error('Format alamat email tidak valid.');
            if (f.social_url && !/^https?:\/\/.+\..+/.test(f.social_url)) throw new Error('Link sosial media harus diawali https://');
            await upsertContact(user!.id, f.wa.replace(/[\s-]/g, ''), f.email.trim());
            await patch('profiles', user!.id, { full_name: f.full_name.trim(), bio: f.bio.trim(), social_url: f.social_url.trim(), province: loc.province, city: loc.city, district: loc.district });
            // `wa_verified` tidak dikirim klien: database mencabutnya otomatis bila nomor berubah
            await refresh(); toast.success('Profil tersimpan.');
          } catch (e) { toast.error(friendlyError(errMsg(e))); } finally { setBusy(false); }
        }
        async function photo(file?: File) {
          if (!file) return; setBusy(true);
          try { const url = await uploadAvatar(user!.id, file); await patch('profiles', user!.id, { avatar_url: url }); await refresh(); toast.success('Foto profil tersimpan.'); } catch (e) { toast.error(friendlyError(errMsg(e))); } finally { setBusy(false); }
        }
        const startWa = async () => {
          setWaBusy(true);
          try { setCode(await waStartVerification(user!.id)); setCodeInput(''); }
          catch (e) { toast.error(friendlyError(errMsg(e))); } finally { setWaBusy(false); }
        };
        const confirmWa = async () => {
          setWaBusy(true);
          try {
            if (await waConfirmVerification(user!.id, codeInput)) { setCode(''); setCodeInput(''); await refresh(); toast.success('WhatsApp terkonfirmasi.'); }
            else toast.error('Kode salah. Periksa lagi pesan yang kamu kirim ke nomormu sendiri.');
          } catch (e) { toast.error(friendlyError(errMsg(e))); } finally { setWaBusy(false); }
        };
        const toggle = async (s: Service) => {
          try { await patch('services', s.id, { is_active: !s.is_active }); setMine((x) => x.map((y) => (y.id === s.id ? { ...y, is_active: !s.is_active } : y))); toast.success(s.is_active ? 'Jasa diarsipkan.' : 'Jasa aktif kembali.'); }
          catch (e) { toast.error(friendlyError(errMsg(e))); }
        };

        return (
          <div className="mx-auto max-w-2xl pt-6">
            <div className="flex items-center gap-4">
              <Avatar p={profile} size={72} />
              <div className="min-w-0"><h1 className="truncate text-xl font-extrabold tracking-tight md:text-2xl">{profile.full_name || 'Pengguna baru'}</h1><div className="mt-1 flex flex-wrap gap-1.5"><NewBadge p={profile} /><TrustBadge p={profile} /></div>
                <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-primary hover:underline"><Camera size={14} strokeWidth={1.75} />{profile.avatar_url ? 'Ganti foto' : 'Unggah foto profil'}<input type="file" accept="image/*" className="hidden" onChange={(e) => photo(e.target.files?.[0])} /></label></div>
            </div>

            {next && profile && completeness(profile, contactEmail).canPublish && (
              <div className="alert-success mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                <p className="flex-1"><b className="font-semibold">Data wajib sudah lengkap.</b> Lanjutkan form yang tadi kamu isi; drafnya masih tersimpan.</p>
                <Link href={next} className="btn-primary !py-2">Lanjutkan<ArrowRight size={16} strokeWidth={2} /></Link>
              </div>
            )}
            {c.missing.length > 0 && (
              <div className="alert-danger mt-4">
                <p className="flex items-center gap-2 font-semibold"><TriangleAlert size={16} strokeWidth={1.75} />Data wajib belum lengkap</p>
                <p className="mt-1 text-xs opacity-90">Sebelum bisa menerbitkan jasa, mengirim penawaran, atau memasang permintaan, lengkapi:</p>
                <ul className="mt-2 list-disc pl-5">{c.missing.map((m) => <li key={m.key}>{m.label}</li>)}</ul>
              </div>
            )}

            <div className="card mt-4">
              <div className="flex items-center justify-between"><p className="font-semibold">Kelengkapan profil</p><b className={c.canPublish ? 'text-success-fg' : 'text-warn-fg'}>{c.pct}%</b></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full ${c.canPublish ? 'bg-primary' : 'bg-accent'}`} style={{ width: `${c.pct}%` }} /></div>
              <ul className="mt-3 space-y-1 text-xs">{c.items.map((i) => <li key={i.key} className={`flex items-center gap-1.5 ${i.ok ? 'text-success-fg' : i.req ? 'text-danger-fg' : 'text-ink-muted'}`}>{i.ok ? <Check size={14} strokeWidth={2} /> : <Circle size={12} strokeWidth={1.75} />} {i.label}{i.req ? ' (wajib)' : ''}</li>)}</ul>
              <p className="mt-3 text-xs text-ink-faint">{c.canPublish ? 'Semua syarat terpenuhi. Kamu bisa menerbitkan jasa dan mengirim penawaran.' : 'Isi semua data wajib dan capai minimal 80%.'}</p>
              <div className="mt-4 grid grid-cols-4 gap-2 border-t border-line pt-3 text-center text-[11px] text-ink-muted">
                <div><b className="block text-base text-ink">{trustScore(profile)}</b>Trust</div><div><b className="block text-base text-ink">{ageDays(profile)}</b>Hari</div>
                <div><b className="block text-base text-ink">{profile.completed_orders}</b>Selesai</div><div><b className="block text-base text-ink">{avgRating(profile) ? avgRating(profile).toFixed(1) : '-'}</b>Rating</div>
              </div>
            </div>

            <label className="label">Nama lengkap</label><input className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
            <label className="label">Bio singkat (min. 10 karakter)</label><textarea className="input" rows={3} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
            <label className="label">Alamat email<Req /></label><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="nama@email.com" />
            <label className="label">Alamat domisili<Req /></label><LocationPicker value={loc} onChange={setLoc} />
            <label className="label">Link sosial media / portofolio (Instagram, LinkedIn, TikTok, GitHub, website)</label><input className="input" value={f.social_url} onChange={(e) => setF({ ...f, social_url: e.target.value })} placeholder="https://instagram.com/namamu" />

            <label className="label">Nomor WhatsApp aktif<Req /></label>
            <input className="input" inputMode="tel" value={f.wa} onChange={(e) => { setF({ ...f, wa: e.target.value }); setCode(''); }} placeholder="08123456789" />
            <p className="mt-1 text-xs text-ink-faint">Nomor tidak pernah tampil di halaman publik; hanya pengguna yang sudah masuk yang bisa menghubungi lewat tombol WhatsApp.</p>
            {waOk ? <p className="mt-2"><span className="badge-success"><Check size={12} strokeWidth={2.25} />WhatsApp terkonfirmasi</span></p> : f.wa.replace(/\D/g, '').length >= 9 && (
              <div className="card mt-2">
                <p className="text-sm font-semibold">Konfirmasi nomor (gratis)</p>
                <p className="mt-1 text-xs text-ink-muted">1) Simpan profil. 2) Buat kode, lalu kirim pesan berisi kode itu ke nomormu sendiri lewat WhatsApp. 3) Ketik kode dari chat tersebut untuk verifikasi. Kode berlaku 15 menit.</p>
                {waChanged ? <p className="mt-2 text-xs text-warn-fg">Nomor berubah: tekan Simpan Profil dulu, baru buat kode.</p> : !code ? (
                  <button className="btn-ghost mt-2 w-full" disabled={waBusy} onClick={startWa}>{waBusy ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} strokeWidth={1.75} />}Buat kode verifikasi</button>
                ) : (
                  <>
                    <a className="btn-ghost mt-2 w-full" href={waLink(f.wa, `Konfirmasi JasaKita: ${code}`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} strokeWidth={1.75} />Kirim kode via WhatsApp ke nomormu</a>
                    <div className="mt-2 flex gap-2">
                      <input className="input tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-label="Kode verifikasi" placeholder="Kode 6 digit" value={codeInput} onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ''))} />
                      <button className="btn-primary shrink-0" disabled={waBusy || codeInput.length !== 6} onClick={confirmWa}>{waBusy ? <Loader2 size={16} className="animate-spin" /> : 'Verifikasi'}</button>
                    </div>
                    <button className="mt-2 text-xs font-medium text-ink-muted hover:text-primary" disabled={waBusy} onClick={startWa}>Buat kode baru</button>
                  </>
                )}
                <p className="mt-2 text-[11px] text-ink-faint">Catatan: verifikasi mandiri ini memastikan nomor tersimpan benar dan dikonfirmasi lewat server, tetapi belum setara OTP resmi.</p>
              </div>
            )}

            <button className="btn-primary mt-4 w-full" disabled={busy} onClick={() => save()}>{busy ? 'Menyimpan…' : 'Simpan Profil'}</button>

            <div className="mt-8 flex items-center justify-between"><h2 className="font-bold">Jasa saya</h2><Link href="/jasa/baru" className="link inline-flex items-center gap-1 text-sm"><Plus size={15} strokeWidth={2} />Tambah jasa</Link></div>
            <div className="mt-3 space-y-2">
              {mine.map((s) => (
                <div key={s.id} className="card flex items-center gap-3 !p-3"><Link href={`/cari/${s.id}`} className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{s.title}</p><p className="truncate text-xs text-ink-faint">{tiers(s)[0] ? `${rp(tiers(s)[0].price)} · ` : ''}{warrantyLabel(s.warranty_days)}</p></Link>
                  <button className={`${s.is_active ? 'badge-success' : 'badge-neutral'} !py-1 transition hover:brightness-95`} title="Ketuk untuk mengubah status" onClick={() => toggle(s)}>{s.is_active ? 'Aktif' : 'Diarsipkan'}</button>
                  <Link href={`/jasa/${s.id}/edit`} aria-label={`Edit ${s.title}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-ink-muted transition hover:bg-muted hover:text-primary"><Pencil size={15} strokeWidth={1.75} /></Link></div>
              ))}
              {!mine.length && <p className="text-sm text-ink-faint">Belum ada jasa yang diterbitkan.</p>}
            </div>

            <div className="card mt-8">
              <p className="flex items-center gap-2 font-semibold"><Palette size={17} strokeWidth={1.75} className="text-primary" />Tampilan</p>
              <p className="mb-3 mt-1 text-xs text-ink-muted">Pilih tema yang paling nyaman di matamu. Pilihan tersimpan di perangkat ini.</p>
              <ThemeSegmented />
            </div>

            <div className="mt-6 space-y-2">
              <button className="btn-ghost w-full" onClick={signOut}><LogOut size={16} strokeWidth={1.75} />Keluar</button>
              <p className="pt-2 text-center text-[11px] text-ink-faint">JasaKita v{APP_VERSION}</p>
              {isDemo && <button className="w-full text-center text-xs text-ink-faint underline" onClick={() => async () => { if (await confirm({ tone: 'danger', title: 'Reset data demo?', message: 'Semua data demo di perangkat ini (jasa, permintaan, pesanan, akun buatanmu) kembali ke kondisi awal.', confirmLabel: 'Reset' })) { resetDemo(); location.href = '/'; } }}>Reset data demo</button>}
            </div>
          </div>
        );
      })()}
    </RequireAuth>
  );
}
