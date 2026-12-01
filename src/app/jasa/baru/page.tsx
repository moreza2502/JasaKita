'use client';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { insert } from '@/lib/db';
import { GateBanner, RequireAuth } from '@/components/Gate';
import PageHeader from '@/components/PageHeader';
import ServiceForm from '@/components/ServiceForm';
import { useToast } from '@/components/Toast';

export default function JasaBaru() {
  const { user } = useAuth(); const router = useRouter(); const toast = useToast();
  return (
    <RequireAuth>
      <div className="mx-auto max-w-2xl">
        <PageHeader back="/profil" title="Tawarkan Jasa" subtitle="Terbitkan layananmu. Gratis, tanpa komisi." crumbs={[{ label: 'Profil', href: '/profil' }, { label: 'Jasa baru' }]} />
        <GateBanner draft />
        <ServiceForm draftKey={user ? `jasakita-draft:service:${user.id}` : null} submitLabel="Terbitkan Jasa"
          onSubmit={async (row) => {
            const r = await insert('services', { ...row, provider_id: user!.id, is_active: true });
            toast.success('Jasa berhasil diterbitkan.');
            router.push(`/cari/${r.id}`);
          }} />
      </div>
    </RequireAuth>
  );
}
