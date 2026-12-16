import '@/app/ui/global.css';
import { inter } from '@/app/ui/fonts';
import { readPreferences } from '@/app/lib/preferences';
import { LanguageProvider } from '@/app/ui/preferences-provider';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: {
    template: '%s | Acme Dashboard',
    default: 'Acme Dashboard',
  },
  description: 'Acme Logistics dashboard for managing customers, deliveries, and billing.',
  metadataBase: new URL('https://next-learn-dashboard.vercel.sh'),
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { language, theme } = await readPreferences();
  return (
    <html lang={language} data-theme={theme}>
      <body className={`${inter.className} antialiased`}>
        <LanguageProvider language={language}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
