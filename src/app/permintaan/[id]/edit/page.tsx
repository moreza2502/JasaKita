'use client';
import Link from 'next/link';
import { notFound, useParams, useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { get, list, patch } from '@/lib/db';
import { useLoad } from '@/lib/hooks';
import { RequireAuth } from '@/components/Gate';
import PageHeader from '@/components/PageHeader';
import RequestForm from '@/components/RequestForm';
import { ErrorState, SkeletonDetail } from '@/components/Skeleton';
import { useToast } from '@/components/Toast';

export default function EditPermintaan() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth(); const router = useRouter(); const toast = useToast();
  const { data, loading, error, reload } = useLoad(async () => {
    const r = await get('requests', id);
    const bids = r ? await list('bids', { request_id: id }) : [];
    return { r, accepted: bids.some((b) => b.status === 'ACCEPTED'), bidCount: bids.length };
  }, [id, user?.id], !!user);

  const body = () => {
    if (error) return <ErrorState message={error} onRetry={reload} className="mt-6" />;
    if (loading || !data) return <SkeletonDetail />;
    const { r, accepted, bidCount } = data;
    if (!r) notFound();
    const blocked = r.buyer_id !== user?.id ? 'Hanya pembuat permintaan yang bisa mengeditnya.' : accepted ? 'Permintaan ini sudah punya penawaran yang diterima, jadi tidak bisa diedit lagi.' : '';
    if (blocked) return (
      <div className="card mx-auto mt-6 max-w-md text-center">
        <Lock size={28} strokeWidth={1.5} className="mx-auto text-ink-faint" />
        <p className="mt-2 font-semibold">{blocked}</p>
        <Link href={`/permintaan/${r.id}`} className="btn-ghost mt-4">Kembali ke permintaan</Link>
      </div>
    );
    return (
      <>
        <PageHeader back={`/permintaan/${r.id}`} title="Edit Permintaan" crumbs={[{ label: 'Permintaan', href: '/permintaan' }, { label: r.title, href: `/permintaan/${r.id}` }, { label: 'Edit' }]} />
        {bidCount > 0 && <p className="alert-warn mt-4">Sudah ada {bidCount} penawaran masuk. Penyedia melihat versi terbaru setelah kamu menyimpan, jadi jelaskan perubahan penting di deskripsi.</p>}
        <RequestForm key={r.id} initial={r} requireGate={false} submitLabel="Simpan Perubahan"
          onSubmit={async (row) => { await patch('requests', r.id, row); toast.success('Permintaan diperbarui.'); router.push(`/permintaan/${r.id}`); }} />
      </>
    );
  };
  return <RequireAuth><div className="mx-auto max-w-2xl">{body()}</div></RequireAuth>;
}
