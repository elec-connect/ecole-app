import { getSession } from '@/lib/auth';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { redirect } from 'next/navigation';
import { getTranslations, getFormatter } from 'next-intl/server';

const STATUT_STYLES: Record<string, string> = {
  ABSENT: 'bg-red-100 text-red-700',
  RETARD: 'bg-orange-100 text-orange-700',
  JUSTIFIE: 'bg-blue-100 text-blue-700',
};

export default async function EtudiantAbsencesPage() {
  const t = await getTranslations('EtudiantAbsences');
  const format = await getFormatter();

  const session = await getSession();
  if (!session || session.role !== 'ETUDIANT') redirect('/login');

  const db = await getPrismaDynamic();

  const presences = await db.presence.findMany({
    where: {
      etudiantId: session.id,
      statut: { in: ['ABSENT', 'RETARD', 'JUSTIFIE'] },
    },
    include: {
      cours: { include: { matiere: true, professeur: true } },
    },
    orderBy: { date: 'desc' },
  });

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{t('title')}</h1>
        <p className="text-gray-500 mt-1">{t('count', { count: presences.length })}</p>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-100">
        <table className="w-full bg-white">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">{t('colDate')}</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">{t('colSubject')}</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">{t('colTeacher')}</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">{t('colStatus')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {presences.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-center py-8 text-gray-400 text-sm">
                  {t('noAbsences')}
                </td>
              </tr>
            ) : (
              presences.map((p) => {
                const color = STATUT_STYLES[p.statut] ?? 'bg-gray-100 text-gray-700';
                return (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm">
                      {format.dateTime(new Date(p.date), { dateStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium">{p.cours.matiere.nom}</td>
                    <td className="px-4 py-3 text-sm">
                      {p.cours.professeur.prenom} {p.cours.professeur.nom}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span className={'px-2 py-0.5 rounded-full text-xs font-medium ' + color}>
                        {t(`status_${p.statut}`)}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}