import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getConfig } from '@/lib/config';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { getTranslations } from 'next-intl/server';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  // Accepter SUPER_ADMIN et ADMIN
  if (!session || (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN')) {
    redirect('/login');
  }

  const t = await getTranslations('Menu');
  const tHeader = await getTranslations('Header');

  const db = await getPrismaDynamic();
  const user = await db.user.findUnique({ where: { id: session.id } });
  const config = await getConfig();

  // Compter les demandes d'inscription en attente
  const nbDemandesEnAttente = await db.demandeInscription.count({
    where: { statut: 'EN_ATTENTE' },
  });

  // ⭐ Les labels sont maintenant traduits via t('...')
  const ITEMS_BASE = [
    { href: '/admin/dashboard', label: t('dashboard'), icon: '📊' },
    { href: '/admin/absences', label: t('absences'), icon: '📋' },
    { href: '/admin/utilisateurs', label: t('users'), icon: '👥' },
    { href: '/admin/niveaux', label: t('levels'), icon: '🎓' },
    { href: '/admin/classes', label: t('classes'), icon: '🏫' },
    { href: '/admin/matieres', label: t('subjects'), icon: '📚' },
    { href: '/admin/salles', label: t('rooms'), icon: '🚪' },
    { href: '/admin/volume-horaire', label: t('volume'), icon: '⏱️' },
    { href: '/admin/cours', label: t('courses'), icon: '📖' },
    { href: '/admin/emplois', label: t('schedules'), icon: '🗓️' },
    { href: '/admin/emplois/generer', label: t('generateSchedule'), icon: '🤖' },
    { href: '/admin/moyennes', label: t('averages'), icon: '📈' },
    { href: '/admin/archives', label: t('archives'), icon: '📦' },
    { href: '/admin/demandes-inscription', label: t('requests'), icon: '📝' },
    { href: '/admin/comptabilite', label: t('accounting'), icon: '💰' },
    { href: '/admin/seances', label: t('sessions'), icon: '🕒' },
  ];

  const ITEMS_SUPER_ADMIN = [
    { href: '/admin/configuration', label: t('config'), icon: '⚙️' },
    { href: '/admin/reinitialisation', label: t('resetYear'), icon: '⚠️' },
  ];

  // ⭐ Les liens SUPER_ADMIN ne sont visibles que par le SUPER_ADMIN
  const items =
    session.role === 'SUPER_ADMIN'
      ? [...ITEMS_BASE, ...ITEMS_SUPER_ADMIN]
      : ITEMS_BASE;

  // Ajouter le badge sur l'item "Demandes d'inscription"
  const itemsAvecBadge = items.map((item) =>
    item.href === '/admin/demandes-inscription'
      ? { ...item, badge: nbDemandesEnAttente }
      : item
  );

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar
        items={itemsAvecBadge}
        titre={t('spaceAdmin')}
        logoUrl={config.logoUrl}
      />
      <div className="flex-1 flex flex-col">
        <Header
          nomUtilisateur={user ? user.prenom + ' ' + user.nom : undefined}
          role={
            session.role === 'SUPER_ADMIN'
              ? tHeader('superAdmin')
              : tHeader('admin')
          }
          homeHref="/admin/dashboard"
          homeLabel={t('dashboard')}
        />
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}