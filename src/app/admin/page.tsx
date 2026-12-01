'use client';
import { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { count, list, patch, profilesByIds, queryProfiles, restoreUser, suspendUser, validateReport } from '@/lib/db';
import { dateID, friendlyError, errMsg } from '@/lib/format';
import { useLoad, usePaged } from '@/lib/hooks';
import type { ModLog, Profile, Report, CategorySuggestion } from '@/lib/types';
import { RequireAuth } from '@/components/Gate';
import { Ban } from 'lucide-react';
import { SuggestForm } from '@/components/CategoryPicker';
import { ErrorState, LoadMore, SkeletonDetail, SkeletonGrid } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/Confirm';

export default function Admin() {
  const { profile, loading } = useAuth(); const toast = useToast(); const confirm = useConfirm();
  const [tab, setTab] = useState<'ringkasan' | 'laporan' | 'pengguna' | 'kategori' | 'log'>('ringkasan');
  const isAdmin = !!profile?.is_admin;
  // Metrik dihitung di database (count), bukan mengunduh seluruh tabel
  const stats = useLoad(async () => {
    const [users, svc, req, ord, closed, suspended, rejected] = await Promise.all([
      count('profiles'), count('services', { is_active: true }), count('requests'), count('orders'), count('orders', { status: 'CLOSED' }), count('profiles', { status: 'SUSPENDED' }), count('mod_logs', { verdict: 'REJECTED' }),
    ]);
    return { users, svc, req, ord, closed, suspended, rejected };
  }, [], isAdmin);
  // Antrean moderasi + profil HANYA untuk id yang muncul di antrean
  const q = useLoad(async () => {
    const [reports, logs, sugg] = await Promise.all([list('reports'), list('mod_logs', {}, { limit: 100 }), list('category_suggestions')]);
    const pm = await profilesByIds([...reports.flatMap((r) => [r.target_id, r.reporter_id]), ...logs.map((l) => l.user_id), ...sugg.map((x) => x.user_id)]);
    return { reports, logs, sugg, pm };
  }, [], isAdmin);
  const users = usePaged((page) => queryProfiles(page), [], isAdmin && tab === 'pengguna');
  const d = q.data || { reports: [] as Report[], logs: [] as ModLog[], sugg: [] as CategorySuggestion[], pm: {} as Record<string, Profile> };
  const sugg = d.sugg;
  const load = () => { q.reload(); stats.reload(); if (tab === 'pengguna') users.reload(); };

  if (loading) return <SkeletonDetail />;
  return (
    <RequireAuth>
      {!profile?.is_admin ? <div className="card mt-6 text-center text-sm text-ink-muted">Halaman ini khusus Admin. Akun kamu tidak punya akses.</div> : (() => {
        const name = (id: string | null) => !id ? '(akun terhapus)' : d.pm[id]?.full_name || users.rows.find((u) => u.id === id)?.full_name || id;
        const validCount = (id: string) => d.reports.filter((r) => r.target_id === id && r.status === 'VALID').length;
        const pending = d.reports.filter((r) => r.status === 'PENDING');
        const st = stats.data;
        const metrics: [string, number | string][] = [['Pengguna', st?.users ?? '…'], ['Jasa aktif', st?.svc ?? '…'], ['Permintaan', st?.req ?? '…'], ['Pesanan', st?.ord ?? '…'], ['Laporan menunggu', q.data ? pending.length : '…'], ['Akun ditangguhkan', st?.suspended ?? '…'], ['Konten ditolak AI', st?.rejected ?? '…'], ['Pesanan selesai', st?.closed ?? '…']];
        const act = async (fn: () => Promise<unknown>, ok: string) => { try { const r = await fn(); toast.success(typeof r === 'number' && r >= 3 ? `${ok} Akun otomatis DITANGGUHKAN (${r} laporan valid).` : ok); load(); } catch (e) { toast.error(friendlyError(errMsg(e))); } };
        const suspend = async (u: Profile) => {
          if (!(await confirm({ tone: 'danger', title: `Suspend ${u.full_name || 'akun ini'}?`, message: 'Akun tidak bisa bertransaksi dan SEMUA listing jasanya disembunyikan dari pencarian. Bisa dipulihkan kapan saja.', confirmLabel: 'Suspend Akun' }))) return;
          act(() => suspendUser(u.id), 'Akun ditangguhkan & semua listing disembunyikan.');
        };
        return (
          <div className="pt-6">
            <h1 className="text-2xl font-extrabold tracking-tight md:text-3xl">Dashboard Admin</h1>
            <div className="mt-4 flex gap-2 overflow-x-auto">{(['ringkasan', 'laporan', 'pengguna', 'kategori', 'log'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`chip whitespace-nowrap !py-1.5 capitalize transition ${tab === t ? '!border-primary !bg-primary/10 font-semibold !text-primary' : 'hover:!text-ink'}`}>{t === 'log' ? 'Log Moderasi AI' : t}{t === 'kategori' && sugg.some((x) => x.status === 'PENDING') ? ` (${sugg.filter((x) => x.status === 'PENDING').length})` : ''}{t === 'laporan' && pending.length ? ` (${pending.length})` : ''}</button>)}</div>
            {(q.error || stats.error) && <ErrorState message={q.error || stats.error} onRetry={load} className="mt-4" />}

            {tab === 'ringkasan' && <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">{metrics.map(([k, v]) => <div key={k} className="card"><p className="text-3xl font-extrabold tabular-nums text-primary">{v}</p><p className="text-xs text-ink-muted">{k}</p></div>)}</div>}

            {tab !== 'ringkasan' && tab !== 'pengguna' && q.loading && <SkeletonGrid n={4} variant="row" className="mt-4 grid gap-3 md:grid-cols-2" />}
            {tab === 'laporan' && !q.loading && <div className="mt-4 grid gap-3 md:grid-cols-2">
              {d.reports.map((r) => (
                <div key={r.id} className="card text-sm">
                  <div className="flex items-center justify-between"><span className={r.status === 'PENDING' ? 'badge-warn' : r.status === 'VALID' ? 'badge-danger' : 'badge-neutral'}>{r.status}</span><span className="text-[11px] text-ink-faint">{dateID(r.created_at)}</span></div>
                  <p className="mt-2"><b>{name(r.target_id)}</b> dilaporkan oleh {name(r.reporter_id)}</p>
                  <p className="text-ink-muted">Alasan: {r.reason}</p><p className="mt-1 text-ink-muted">Bukti: {r.evidence}</p>
                  <p className="mt-1 text-xs text-ink-faint">Laporan valid terhadap akun ini: {validCount(r.target_id)}/3</p>
                  {r.status === 'PENDING' && <div className="mt-3 flex gap-2"><button className="btn-danger flex-1" onClick={async () => { if (await confirm({ tone: 'danger', title: 'Validasi laporan ini?', message: `Laporan valid ke-3 terhadap ${name(r.target_id)} otomatis menangguhkan akunnya.`, confirmLabel: 'Validasi' })) act(() => validateReport(r.id, r.target_id), 'Laporan divalidasi.'); }}>Validasi</button><button className="btn-ghost flex-1" onClick={() => act(() => patch('reports', r.id, { status: 'REJECTED' }), 'Laporan ditolak.')}>Tolak</button></div>}
                </div>
              ))}
              {!d.reports.length && <p className="text-sm text-ink-faint">Belum ada laporan.</p>}
            </div>}

            {tab === 'pengguna' && (users.error ? <ErrorState message={users.error} onRetry={users.reload} className="mt-4" /> : users.loading ? <SkeletonGrid n={6} variant="row" className="mt-4 grid gap-2 md:grid-cols-2" /> : <><div className="mt-4 grid gap-2 md:grid-cols-2">
              {users.rows.map((u) => (
                <div key={u.id} className="card flex items-center gap-3 !p-3 text-sm"><div className="min-w-0 flex-1"><p className="truncate font-semibold">{u.full_name} {u.is_admin && <span className="chip ml-1">admin</span>}</p><p className="text-xs text-ink-faint">{u.status === 'SUSPENDED' ? <span className="inline-flex items-center gap-1 font-semibold text-danger-fg"><Ban size={12} strokeWidth={2} />SUSPENDED</span> : 'Aktif'} · laporan valid {validCount(u.id)}</p></div>
                  {!u.is_admin && (u.status === 'SUSPENDED' ? <button className="btn-primary !py-2" onClick={() => act(() => restoreUser(u.id), 'Akun dipulihkan.')}>Pulihkan</button> : <button className="btn-danger !py-2" onClick={() => suspend(u)}>Suspend</button>)}
                </div>
              ))}
            </div><LoadMore hasMore={users.hasMore} loading={users.loadingMore} onClick={users.loadMore} /></>)}

            {tab === 'kategori' && !q.loading && <div className="mt-4 space-y-3">
              <div className="card text-sm text-ink-muted">Daftar bawaan sudah memuat 22 kategori (A–E) dan bidang <b>F · Kategori Tambahan</b> sebagai bahan pertimbangan. Usulan dari pengguna muncul di bawah; tekan <b>Setujui</b> agar langsung tampil di aplikasi.</div>
              {sugg.map((x) => (
                <div key={x.id} className="card text-sm">
                  <div className="flex items-center justify-between"><span className={x.status === 'PENDING' ? 'badge-warn' : x.status === 'APPROVED' ? 'badge-success' : 'badge-danger'}>{x.status}</span><span className="text-[11px] text-ink-faint">Bidang {x.group_id} · {dateID(x.created_at)}</span></div>
                  <p className="mt-2 font-semibold">{x.category_name}</p><p className="text-ink-muted">{x.items}</p><p className="mt-1 text-xs text-ink-faint">diusulkan oleh {name(x.user_id)}</p>
                  {x.status === 'PENDING' && <div className="mt-3 flex gap-2"><button className="btn-primary flex-1" onClick={() => act(() => patch('category_suggestions', x.id, { status: 'APPROVED' }), 'Kategori disetujui dan sudah tampil.')}>Setujui</button><button className="btn-ghost flex-1" onClick={() => act(() => patch('category_suggestions', x.id, { status: 'REJECTED' }), 'Usulan ditolak.')}>Tolak</button></div>}
                </div>
              ))}
              {!sugg.length && <p className="text-sm text-ink-faint">Belum ada usulan kategori.</p>}
              <h3 className="pt-2 font-bold">Tambah kategori langsung</h3>
              <SuggestForm asAdmin onDone={load} />
            </div>}

            {tab === 'log' && !q.loading && <div className="mt-4 space-y-2">
              {d.logs.map((l) => (
                <div key={l.id} className="card !p-3 text-sm"><div className="flex items-center justify-between"><span className={l.verdict === 'REJECTED' ? 'badge-danger' : 'badge-success'}>{l.verdict}</span><span className="text-[11px] text-ink-faint">{l.kind} · {dateID(l.created_at)}</span></div>
                  <p className="mt-2 font-semibold">{l.title}</p><p className="text-xs text-ink-faint">oleh {name(l.user_id)}</p>{l.reason && <p className="mt-1 text-xs text-danger-fg">{l.reason}</p>}</div>
              ))}
              {!d.logs.length && <p className="text-sm text-ink-faint">Belum ada log.</p>}
              {d.logs.length >= 100 && <p className="text-center text-xs text-ink-faint">Menampilkan 100 log terbaru.</p>}
            </div>}
          </div>
        );
      })()}
    </RequireAuth>
  );
}
