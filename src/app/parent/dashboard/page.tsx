import { getSession } from '@/lib/auth';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AnnoncesRecentesParent } from '@/components/AnnoncesRecentesParent';
import { getTranslations } from 'next-intl/server';

export const dynamic = 'force-dynamic';

export default async function ParentDashboard() {
  const t = await getTranslations('ParentDashboard');
  const session = await getSession();
  if (!session) return null;

  const db = await getPrismaDynamic();
  const liens = await db.parentEleve.findMany({
    where: { parentId: session.id },
    include: {
      eleve: {
        include: {
          inscriptions: {
            include: { classe: true },
            orderBy: { anneeScolaire: 'desc' },
            take: 1,
          },
          notes: true,
          presences: { where: { statut: { in: ['ABSENT', 'RETARD'] } } },
        },
      },
    },
  });

  const liensAvecDevoirs = await Promise.all(
    liens.map(async (lien) => {
      const classe = lien.eleve.inscriptions[0]?.classe;
      let nbDevoirs = 0;
      if (classe) {
        nbDevoirs = await db.devoir.count({
          where: {
            cours: { classeId: classe.id },
            deadline: { gte: new Date() },
          },
        });
      }
      return { ...lien, nbDevoirs };
    })
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{t('myChildren')}</h1>
        <p className="text-gray-500 mt-1">{liensAvecDevoirs.length} {t('childrenCount')}</p>
      </div>

      {liensAvecDevoirs.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <p className="text-gray-500 text-sm">{t('noChildren')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {liensAvecDevoirs.map((lien) => {
            const eleve = lien.eleve;
            const classe = eleve.inscriptions[0]?.classe;
            return (
              <div key={lien.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900">
                      {eleve.prenom} {eleve.nom}
                    </h2>
                    <p className="text-sm text-gray-500">
                      {classe ? classe.nom + ' (' + classe.niveau + ')' : t('noClass')}
                    </p>
                    {lien.relation && (
                      <p className="text-xs text-gray-400 mt-1">{t('relation')} : {lien.relation}</p>
                    )}
                  </div>
                  <div className="text-3xl">👨‍🎓</div>
                </div>

                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="bg-blue-50 rounded-lg p-3">
                    <p className="text-xs text-blue-700 uppercase">{t('notes')}</p>
                    <p className="text-xl font-bold text-blue-700">{eleve.notes.length}</p>
                  </div>
                  <div className="bg-orange-50 rounded-lg p-3">
                    <p className="text-xs text-orange-700 uppercase">{t('absences')}</p>
                    <p className="text-xl font-bold text-orange-700">{eleve.presences.length}</p>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-3">
                    <p className="text-xs text-purple-700 uppercase">{t('homework')}</p>
                    <p className="text-xl font-bold text-purple-700">{lien.nbDevoirs}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  <Link href={'/parent/enfant/' + eleve.id + '/notes'} className="text-center text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 rounded">
                    📝 {t('notes')}
                  </Link>
                  <Link href={'/parent/enfant/' + eleve.id + '/absences'} className="text-center text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 rounded">
                    📅 {t('absences')}
                  </Link>
                  <Link href={'/parent/enfant/' + eleve.id + '/devoirs'} className="text-center text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 rounded">
                    📚 {t('homework')}
                  </Link>
                  <Link href={'/parent/enfant/' + eleve.id + '/bulletin'} className="text-center text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 py-2 rounded">
                    📄 {t('reportCard')}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AnnoncesRecentesParent />
    </div>
  );
}