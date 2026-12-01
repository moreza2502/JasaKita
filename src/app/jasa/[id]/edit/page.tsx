'use client';
import Link from 'next/link';
import { notFound, useParams, useRouter } from 'next/navigation';
import { Archive, ArchiveRestore, Eye, Lock, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { get, patch, remove } from '@/lib/db';
import { useLoad } from '@/lib/hooks';
import { friendlyError, errMsg } from '@/lib/format';
import { RequireAuth } from '@/components/Gate';
import PageHeader from '@/components/PageHeader';
import ServiceForm from '@/components/ServiceForm';
import { ErrorState, SkeletonDetail } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';
import { useConfirm } from '@/components/Confirm';

export default function EditJasa() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth(); const router = useRouter(); const toast = useToast(); const confirm = useConfirm();
  const { data: s, loading, error, reload, setData } = useLoad(() => get('services', id), [id, user?.id], !!user);

  const body = () => {
    if (error) return <ErrorState message={error} onRetry={reload} className="mt-6" />;
    if (loading || s === undefined) return <SkeletonDetail />;
    if (!s) notFound();
    const owner = s.provider_id === user?.id || !!profile?.is_admin;
    if (!owner) return (
      <div className="card mx-auto mt-6 max-w-md text-center">
        <Lock size={28} strokeWidth={1.5} className="mx-auto text-ink-faint" />
        <p className="mt-2 font-semibold">Hanya pemilik jasa yang bisa mengedit</p>
        <Link href={`/cari/${s.id}`} className="btn-ghost mt-4">Lihat jasa</Link>
      </div>
    );
    const toggle = async () => {
      const next = !s.is_active;
      if (!next && !(await confirm({ title: 'Arsipkan jasa ini?', message: 'Jasa disembunyikan dari pencarian, tapi datanya tetap tersimpan dan bisa diaktifkan kembali kapan saja.', confirmLabel: 'Arsipkan' }))) return;
      try { await patch('services', s.id, { is_active: next }); setData({ ...s, is_active: next }); toast.success(next ? 'Jasa aktif kembali dan tampil di pencarian.' : 'Jasa diarsipkan.'); }
      catch (e) { toast.error(friendlyError(errMsg(e))); }
    };
    const del = async () => {
      if (!(await confirm({ tone: 'danger', title: 'Hapus jasa secara permanen?', message: <>“{s.title}” akan dihapus dan tidak bisa dikembalikan. Pesanan yang sudah ada tetap tersimpan. Jika hanya ingin menyembunyikan sementara, pilih <b>Arsipkan</b>.</>, confirmLabel: 'Hapus permanen' }))) return;
      try { await remove('services', s.id); toast.success('Jasa dihapus.'); router.replace('/profil'); }
      catch (e) { toast.error(friendlyError(errMsg(e))); }
    };
    return (
      <>
        <PageHeader back="/profil" title="Edit Jasa" crumbs={[{ label: 'Profil', href: '/profil' }, { label: 'Jasa saya' }, { label: 'Edit' }]}
          subtitle={<span className="inline-flex flex-wrap items-center gap-2">Status: <span className={s.is_active ? 'badge-success' : 'badge-neutral'}>{s.is_active ? 'Aktif' : 'Diarsipkan'}</span><Link href={`/cari/${s.id}`} className="link inline-flex items-center gap-1 text-xs"><Eye size={13} strokeWidth={1.75} />Lihat halaman publik</Link></span>} />
        <ServiceForm key={s.id} initial={s} requireGate={false} submitLabel="Simpan Perubahan"
          onSubmit={async (row) => { await patch('services', s.id, row); setData({ ...s, ...row }); toast.success('Perubahan jasa tersimpan.'); router.push(`/cari/${s.id}`); }} />
        <section className="card mt-8 !border-danger-line">
          <h2 className="font-bold">Arsip & hapus</h2>
          <p className="mt-1 text-sm text-ink-muted">Arsipkan untuk menyembunyikan sementara. Hapus untuk menghilangkan listing secara permanen.</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button type="button" className="btn-ghost flex-1" onClick={toggle}>{s.is_active ? <><Archive size={16} strokeWidth={1.75} />Arsipkan</> : <><ArchiveRestore size={16} strokeWidth={1.75} />Aktifkan kembali</>}</button>
            <button type="button" className="btn-danger flex-1" onClick={del}><Trash2 size={16} strokeWidth={1.75} />Hapus Jasa</button>
          </div>
        </section>
      </>
    );
  };
  return <RequireAuth><div className="mx-auto max-w-2xl">{body()}</div></RequireAuth>;
}
