import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getConfig } from '@/lib/config';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { getTranslations } from 'next-intl/server';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('ParentSidebar');
  const session = await getSession();
  if (!session || session.role !== 'PARENT') redirect('/login');

  const db = await getPrismaDynamic();
  const user = await db.user.findUnique({ where: { id: session.id } });
  const config = await getConfig();

  const ITEMS = [
    { href: '/parent/dashboard', label: t('dashboard'), icon: '👨‍👩‍👧' },
    { href: '/parent/annonces', label: t('announcements'), icon: '📢' },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar items={ITEMS} titre={t('title')} logoUrl={config.logoUrl} />
      <div className="flex-1 flex flex-col">
        <Header
          nomUtilisateur={user ? user.prenom + ' ' + user.nom : undefined}
          role={t('role')}
          homeHref="/parent/dashboard"
          homeLabel={t('dashboard')}
        />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}