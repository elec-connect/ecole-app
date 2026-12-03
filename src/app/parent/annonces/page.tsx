import { getSession } from '@/lib/auth';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getTranslations, getFormatter } from 'next-intl/server';

export const dynamic = 'force-dynamic';

const TYPE_STYLES: Record<string, { color: string; icon: string }> = {
  INFO: { color: 'bg-blue-50 border-blue-200 text-blue-900', icon: '📢' },
  RETARD: { color: 'bg-amber-50 border-amber-200 text-amber-900', icon: '⏰' },
  ANNULATION: { color: 'bg-red-50 border-red-200 text-red-900', icon: '❌' },
  DEVOIR: { color: 'bg-purple-50 border-purple-200 text-purple-900', icon: '📝' },
  AUTRE: { color: 'bg-gray-50 border-gray-200 text-gray-900', icon: '📌' },
};

export default async function ParentAnnoncesPage() {
  const t = await getTranslations('ParentAnnonces');
  const format = await getFormatter();

  const session = await getSession();
  if (!session || session.role !== 'PARENT') redirect('/login');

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
        },
      },
    },
  });

  const eleves = liens.map((l) => l.eleve);
  const classeIds = eleves
    .map((e) => e.inscriptions[0]?.classeId)
    .filter(Boolean) as string[];

  if (classeIds.length === 0) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-gray-900">📢 {t('title')}</h1>
        <div className="bg-white p-8 rounded-xl text-center text-gray-500">
          <p className="text-4xl mb-2">📢</p>
          <p>{t('noChildInClass')}</p>
          <p className="text-xs text-gray-400 mt-1">{t('contactAdmin')}</p>
        </div>
      </div>
    );
  }

  const maintenant = new Date();
  const annonces = await db.annonce.findMany({
    where: {
      classeId: { in: classeIds },
      OR: [{ expireLe: null }, { expireLe: { gt: maintenant } }],
    },
    include: {
      classe: { select: { id: true, nom: true, niveau: true } },
      professeur: { select: { id: true, nom: true, prenom: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  const annoncesParClasse = new Map<string, typeof annonces>();
  for (const a of annonces) {
    if (!annoncesParClasse.has(a.classeId)) annoncesParClasse.set(a.classeId, []);
    annoncesParClasse.get(a.classeId)!.push(a);
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">📢 {t('titleFull')}</h1>
        <p className="text-gray-500 mt-1">{t('countForChildren', { count: annonces.length })}</p>
      </div>

      {annonces.length === 0 ? (
        <div className="bg-white p-8 rounded-xl text-center text-gray-500">
          <p className="text-4xl mb-2">📭</p>
          <p>{t('noAnnouncements')}</p>
          <p className="text-xs text-gray-400 mt-1">{t('noAnnouncementsHint')}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Array.from(annoncesParClasse.entries()).map(([classeId, annoncesClasse]) => {
            const classe = annoncesClasse[0].classe;
            return (
              <div key={classeId} className="space-y-3">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  🏫 {classe.nom}
                  <span className="text-sm font-normal text-gray-500">
                    ({classe.niveau}) · {t('countShort', { count: annoncesClasse.length })}
                  </span>
                </h2>
                {annoncesClasse.map((a) => {
                  const style = TYPE_STYLES[a.type] || TYPE_STYLES.INFO;
                  return (
                    <div key={a.id} className={`p-4 rounded-lg border ${style.color}`}>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{style.icon}</span>
                          <span className="text-xs font-medium uppercase opacity-80">
                            {t(`type_${a.type}`)}
                          </span>
                          <span className="text-xs opacity-60">
                            {format.dateTime(new Date(a.createdAt), {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                      </div>
                      <h3 className="font-bold text-base mb-1">{a.titre}</h3>
                      <p className="text-sm whitespace-pre-wrap">{a.contenu}</p>
                      <p className="text-xs mt-3 opacity-70">
                        👨‍🏫 {a.professeur.prenom} {a.professeur.nom}
                        {a.expireLe && (
                          <span className="ml-2">
                            · ⏳ {t('expiresOn', { date: format.dateTime(new Date(a.expireLe), { dateStyle: 'medium' }) })}
                          </span>
                        )}
                      </p>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      <div>
        <Link href="/parent/dashboard" className="text-sm text-blue-600 hover:underline">
          ← {t('backToChildren')}
        </Link>
      </div>
    </div>
  );
}