import './globals.css';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Providers from '@/components/Providers';
import Header from '@/components/Header';
import BottomNav from '@/components/BottomNav';
import { THEME_INIT } from '@/lib/theme';

// Plus Jakarta Sans (variable) di-self-host dari @fontsource-variable, jadi build tidak butuh akses ke Google Fonts.
const jakarta = localFont({
  src: [{ path: './fonts/plus-jakarta-sans-latin-wght-normal.woff2', weight: '200 800', style: 'normal' }],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'JasaKita - Marketplace jasa tanpa komisi',
  description: 'Cari jasa terdekat atau tawarkan keahlianmu. 0% komisi, langsung antara pembeli dan penyedia.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'JasaKita', statusBarStyle: 'default' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
};
export const viewport: Viewport = { themeColor: '#F4F7F5', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={jakarta.variable} suppressHydrationWarning>
      <head>
        {/* Terapkan tema tersimpan sebelum render pertama agar tidak berkedip */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body className="bg-bg font-sans text-ink antialiased">
        <Providers>
          <Header />
          <main className="mx-auto max-w-5xl px-4 pb-6 md:px-6">{children}</main>
          <BottomNav />
        </Providers>
      </body>
    </html>
  );
}
