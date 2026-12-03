import type { Metadata, Viewport } from 'next';
// @ts-ignore Next.js processes global CSS imports at build time.
import './globals.css';
import ServiceWorkerRegister from '@/components/ServiceWorkerRegister';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';

export const metadata: Metadata = {
  title: 'ÉcoleApp — Gestion scolaire',
  description: 'Plateforme de gestion pour lycées et collèges',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icon-192.png',
    apple: '/icon-192.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#1e40af',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Récupérer la locale actuelle (définie dans i18n/request.ts)
  const locale = await getLocale();
  // Récupérer les messages de traduction
  const messages = await getMessages();
  
  // Définir la direction du texte (RTL pour l'arabe, LTR pour les autres)
  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <html lang={locale} dir={dir}>
      <body className="bg-gray-50 text-gray-900 antialiased">
        <NextIntlClientProvider messages={messages}>
          <ServiceWorkerRegister />
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}