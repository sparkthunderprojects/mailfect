import './globals.css';
import type { ReactNode } from 'react';
import { ThemeProvider } from '@/components/theme-provider';
import { SwRegister } from '@/components/sw-register';

export const metadata = { title: 'Sparkcampaign', description: 'Email marketing and transactional email for every brand', applicationName: 'Sparkcampaign', appleWebApp: { capable: true, title: 'Sparkcampaign', statusBarStyle: 'default' as const }, icons: { apple: '/icons/apple-touch-icon.png' } };
export const viewport = { themeColor: '#6366f1', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" />
      </head>
      <body><ThemeProvider>{children}</ThemeProvider><SwRegister /></body>
    </html>
  );
}
