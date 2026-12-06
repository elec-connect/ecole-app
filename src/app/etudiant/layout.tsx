import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getConfig } from '@/lib/config';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { getTranslations } from 'next-intl/server';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('EtudiantSidebar');
  const session = await getSession();
  if (!session || session.role !== 'ETUDIANT') redirect('/login');

  const db = await getPrismaDynamic();
  const user = await db.user.findUnique({ where: { id: session.id } });
  const config = await getConfig();

  const ITEMS = [
    { href: '/etudiant/dashboard', label: t('dashboard'), icon: '🏠' },
    { href: '/etudiant/notes', label: t('notes'), icon: '📝' },
    { href: '/etudiant/absences', label: t('absences'), icon: '📅' },
    { href: '/etudiant/devoirs', label: t('homework'), icon: '📚' },
    { href: '/etudiant/bulletin', label: t('reportCard'), icon: '📄' },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar items={ITEMS} titre={t('title')} logoUrl={config.logoUrl} />
      <div className="flex-1 flex flex-col">
        <Header
          nomUtilisateur={user ? user.prenom + ' ' + user.nom : undefined}
          role={t('role')}
          homeHref="/etudiant/dashboard"
          homeLabel={t('dashboard')}
        />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}