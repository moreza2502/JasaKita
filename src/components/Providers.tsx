'use client';
import { useEffect } from 'react';
import { AuthProvider } from '@/lib/auth';
import InstallPrompt from './InstallPrompt';
import { ToastProvider } from './Toast';
import { ConfirmProvider } from './Confirm';

export default function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return (
    <AuthProvider>
      <ToastProvider>
        <ConfirmProvider>{children}<InstallPrompt /></ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
