'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface Crumb { label: string; href?: string }

// Header halaman dalam: tombol Kembali yang konsisten + breadcrumb singkat + judul
export default function PageHeader({ title, crumbs = [], back = '/', subtitle, children }: { title?: React.ReactNode; crumbs?: Crumb[]; back?: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  const router = useRouter();
  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.back();
    else router.push(back);
  };
  return (
    <div className="pt-4 md:pt-6">
      <div className="flex items-center gap-2">
        <button type="button" onClick={goBack} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-card py-1.5 pl-2 pr-3 text-sm font-medium text-ink-muted transition hover:bg-muted hover:text-ink">
          <ChevronLeft size={18} strokeWidth={1.75} />Kembali
        </button>
        {crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
            <ol className="flex min-w-0 items-center gap-1 text-xs text-ink-faint">
              {crumbs.map((c, i) => (
                <li key={i} className={`flex min-w-0 items-center gap-1 ${i < crumbs.length - 1 ? 'shrink-0' : ''}`}>
                  {i > 0 && <ChevronRight size={12} strokeWidth={1.75} className="shrink-0" />}
                  {c.href ? <Link href={c.href} className="truncate hover:text-primary">{c.label}</Link> : <span className="truncate text-ink-muted" aria-current="page">{c.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
        )}
      </div>
      {title && <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight md:text-3xl">{title}</h1>}
      {subtitle && <p className="mt-1.5 text-sm text-ink-muted">{subtitle}</p>}
      {children}
    </div>
  );
}
