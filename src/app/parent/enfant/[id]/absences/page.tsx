import { getSession } from '@/lib/auth';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { getTranslations, getFormatter } from 'next-intl/server';

const STATUT_STYLES: Record<string, { color: string }> = {
  ABSENT: { color: 'bg-red-100 text-red-700' },
  RETARD: { color: 'bg-orange-100 text-orange-700' },
  JUSTIFIE: { color: 'bg-blue-100 text-blue-700' },
};

export default async function ParentAbsencesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations('ParentAbsences');
  const format = await getFormatter();

  const session = await getSession();
  if (!session || session.role !== 'PARENT') redirect('/login');

  const { id } = await params;
  const db = await getPrismaDynamic();

  const lien = await db.parentEleve.findUnique({
    where: { parentId_eleveId: { parentId: session.id, eleveId: id } },
  });
  if (!lien) notFound();

  const eleve = await db.user.findUnique({
    where: { id },
    include: {
      inscriptions: { include: { classe: true }, orderBy: { anneeScolaire: 'desc' }, take: 1 },
      presences: {
        where: { statut: { in: ['ABSENT', 'RETARD', 'JUSTIFIE'] } },
        include: { cours: { include: { matiere: true, professeur: true } } },
        orderBy: { date: 'desc' },
      },
    },
  });
  if (!eleve) notFound();

  const classe = eleve.inscriptions[0]?.classe;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <Link href="/parent/dashboard" className="text-sm text-blue-600 hover:underline">
          ← {t('back')}
        </Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">
          {t('title', { prenom: eleve.prenom, nom: eleve.nom })}
        </h1>
        <p className="text-gray-500 mt-1">
          {classe ? classe.nom : t('noClass')} · {t('count', { count: eleve.presences.length })}
        </p>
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
            {eleve.presences.length === 0 ? (
              <tr>
                <td colSpan={4} className="text-center py-8 text-gray-400 text-sm">
                  {t('noAbsences')}
                </td>
              </tr>
            ) : (
              eleve.presences.map((p) => {
                const style = STATUT_STYLES[p.statut] ?? { color: 'bg-gray-100 text-gray-700' };
                return (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm">
                      {format.dateTime(new Date(p.date), { dateStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium">{p.cours.matiere.nom}</td>
                    <td className="px-4 py-3 text-sm">{p.cours.professeur.prenom} {p.cours.professeur.nom}</td>
                    <td className="px-4 py-3 text-sm">
                      <span className={'px-2 py-0.5 rounded-full text-xs font-medium ' + style.color}>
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