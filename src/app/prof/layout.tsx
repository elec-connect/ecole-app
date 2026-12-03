import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getConfig } from '@/lib/config';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { getTranslations } from 'next-intl/server';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('ProfSidebar');
  const session = await getSession();
  if (!session || session.role !== 'PROFESSEUR') redirect('/login');

  const db = await getPrismaDynamic();
  const user = await db.user.findUnique({ where: { id: session.id } });
  const config = await getConfig();

  const ITEMS = [
    { href: '/prof/dashboard', label: t('dashboard'), icon: '📊' },
    { href: '/prof/appel', label: t('attendance'), icon: '✅' },
    { href: '/prof/notes', label: t('grades'), icon: '📝' },
    { href: '/prof/devoirs', label: t('homework'), icon: '📚' },
    { href: '/prof/seances', label: t('sessions'), icon: '🕒' },
    { href: '/prof/annonces', label: t('announcements'), icon: '📢' },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar items={ITEMS} titre={t('title')} logoUrl={config.logoUrl} />
      <div className="flex-1 flex flex-col">
        <Header
          nomUtilisateur={user ? user.prenom + ' ' + user.nom : undefined}
          role={t('role')}
          homeHref="/prof/dashboard"
          homeLabel={t('backToDashboard')}
        />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}