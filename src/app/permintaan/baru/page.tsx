'use client';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { insert } from '@/lib/db';
import { GateBanner, RequireAuth } from '@/components/Gate';
import PageHeader from '@/components/PageHeader';
import RequestForm from '@/components/RequestForm';
import { useToast } from '@/components/Toast';

export default function PermintaanBaru() {
  const { user } = useAuth(); const router = useRouter(); const toast = useToast();
  return (
    <RequireAuth>
      <div className="mx-auto max-w-2xl">
        <PageHeader back="/permintaan" title="Pasang Permintaan Jasa" subtitle="Tulis kebutuhanmu, penyedia akan mengirim penawaran." crumbs={[{ label: 'Permintaan', href: '/permintaan' }, { label: 'Pasang baru' }]} />
        <GateBanner draft />
        <RequestForm draftKey={user ? `jasakita-draft:request:${user.id}` : null} submitLabel="Pasang Permintaan"
          onSubmit={async (row) => {
            const r = await insert('requests', { ...row, buyer_id: user!.id, status: 'OPEN' });
            toast.success('Permintaan dipasang. Penyedia bisa mulai mengirim penawaran.');
            router.push(`/permintaan/${r.id}`);
          }} />
      </div>
    </RequireAuth>
  );
}
