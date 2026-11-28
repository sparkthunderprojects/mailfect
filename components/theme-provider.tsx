'use client';
import { ThemeProvider as NextThemes } from 'next-themes';
import { Toaster } from 'sonner';
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemes attribute="class" defaultTheme="system" enableSystem storageKey="mailfect-theme">
      {children}
      <Toaster position="bottom-right" toastOptions={{ style: { background: 'var(--surface)', color: 'var(--text-1)', border: '1px solid var(--border)' } }} />
    </NextThemes>
  );
}
