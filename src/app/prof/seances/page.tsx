import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';

export const dynamic = 'force-dynamic';

async function declarerSeance(formData: FormData) {
  'use server';
  const session = await getSession();
  if (!session || session.role !== 'PROFESSEUR') {
    redirect('/login');
  }

  const dateStr = formData.get('date') as string;
  const heures = parseFloat(formData.get('heures') as string);
  const description = (formData.get('description') as string) || null;
  const coursId = (formData.get('coursId') as string) || null;

  if (!dateStr || isNaN(heures) || heures <= 0) return;

  const dateSeance = new Date(dateStr);
  const aujourdHui = new Date();
  aujourdHui.setHours(23, 59, 59, 999);

  if (dateSeance > aujourdHui) {
    redirect('/prof/seances?erreur=date-future');
  }

  const db = await getPrismaDynamic();

  let horsEmploi = true;

  if (coursId) {
    const cours = await db.cours.findFirst({
      where: { id: coursId, professeurId: session.id },
    });
    if (cours) {
      const jourSemaine = dateSeance.getDay();
      const jourNormalise = jourSemaine === 0 ? 7 : jourSemaine;
      horsEmploi = cours.jourSemaine !== jourNormalise;
    }
  } else {
    const jourSemaine = dateSeance.getDay();
    const jourNormalise = jourSemaine === 0 ? 7 : jourSemaine;
    const coursDuJour = await db.cours.findFirst({
      where: { professeurId: session.id, jourSemaine: jourNormalise },
    });
    horsEmploi = !coursDuJour;
  }

  await db.seanceTravail.create({
    data: {
      professeurId: session.id,
      coursId: coursId || null,
      date: dateSeance,
      heuresDeclarees: heures,
      description,
      statut: 'EN_ATTENTE',
      horsEmploi,
    },
  });

  revalidatePath('/prof/seances');
  redirect('/prof/seances?success=1');
}

async function supprimerSeance(formData: FormData) {
  'use server';
  const session = await getSession();
  if (!session || session.role !== 'PROFESSEUR') {
    redirect('/login');
  }

  const id = formData.get('id') as string;
  if (!id) return;

  const db = await getPrismaDynamic();

  const seance = await db.seanceTravail.findUnique({ where: { id } });
  if (!seance || seance.professeurId !== session.id) {
    redirect('/prof/seances');
  }

  if (seance.statut === 'CONFIRMEE') {
    redirect('/prof/seances?erreur=seance-confirmee');
  }

  await db.seanceTravail.delete({ where: { id } });
  revalidatePath('/prof/seances');
  redirect('/prof/seances');
}

export default async function ProfSeancesPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; erreur?: string }>;
}) {
  const t = await getTranslations('ProfSeances');
  const params = await searchParams;
  const session = await getSession();
  if (!session || session.role !== 'PROFESSEUR') {
    redirect('/login');
  }

  const db = await getPrismaDynamic();

  const seances = await db.seanceTravail.findMany({
    where: { professeurId: session.id },
    include: {
      cours: {
        include: {
          classe: { select: { nom: true } },
          matiere: { select: { nom: true } },
        },
      },
    },
    orderBy: { date: 'desc' },
    take: 50,
  });

  const cours = await db.cours.findMany({
    where: { professeurId: session.id },
    include: {
      classe: { select: { nom: true } },
      matiere: { select: { nom: true } },
    },
  });

  const statutBadge = (s: string) => {
    if (s === 'CONFIRMEE') return 'bg-green-100 text-green-700';
    if (s === 'REJETEE') return 'bg-red-100 text-red-700';
    return 'bg-amber-100 text-amber-700';
  };

  const statutLabel = (s: string) => {
    if (s === 'CONFIRMEE') return t('statusConfirmed');
    if (s === 'REJETEE') return t('statusRejected');
    return t('statusPending');
  };

  const totalConfirmees = seances
    .filter((s) => s.statut === 'CONFIRMEE')
    .reduce((sum, s) => sum + (s.heuresValidees ?? 0), 0);

  const nbHorsEmploi = seances.filter((s) => s.horsEmploi).length;

  const aujourdHui = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">📅 {t('title')}</h1>
        <p className="text-sm text-gray-500">{t('subtitle')}</p>
      </div>

      {params.success && (
        <div className="bg-green-50 border border-green-200 text-green-700 p-3 rounded-lg text-sm">
          ✅ {t('successMessage')}
        </div>
      )}

      {params.erreur === 'date-future' && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-sm">
          ❌ {t('errorFutureDate')}
        </div>
      )}

      {params.erreur === 'seance-confirmee' && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-sm">
          ❌ {t('errorAlreadyConfirmed')}
        </div>
      )}

      {nbHorsEmploi > 0 && (
        <div className="bg-red-50 border border-red-300 text-red-800 p-4 rounded-lg text-sm flex items-start gap-3">
          <span className="text-xl">⚠️</span>
          <div>
            <p className="font-medium">
              {t('warningOffScheduleTitle', { count: nbHorsEmploi })}
            </p>
            <p className="text-xs mt-1">{t('warningOffScheduleDesc')}</p>
          </div>
        </div>
      )}

      <div className="bg-white p-6 rounded-xl shadow-sm border">
        <h2 className="font-semibold mb-3">➕ {t('declareTitle')}</h2>
        <form action={declarerSeance} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-gray-600 mb-1">{t('dateLabel')}</label>
              <input
                name="date"
                type="date"
                required
                max={aujourdHui}
                defaultValue={aujourdHui}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
              <p className="text-xs text-gray-400 mt-1">{t('dateHint')}</p>
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">{t('hoursLabel')}</label>
              <input
                name="heures"
                type="number"
                step="0.5"
                min="0.5"
                required
                placeholder="2"
                className="w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">{t('courseLabel')}</label>
            <select name="coursId" className="w-full border rounded-lg px-3 py-2 text-sm">
              <option value="">{t('noCourseOption')}</option>
              {cours.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.matiere.nom} — {c.classe.nom} ({t('dayShortPrefix')} {c.jourSemaine})
                </option>
              ))}
            </select>
            <p className="text-xs text-amber-600 mt-1">{t('courseHint')}</p>
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">{t('descriptionLabel')}</label>
            <input
              name="description"
              placeholder={t('descriptionPlaceholder')}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm">
            {t('declareButton')}
          </button>
        </form>
      </div>

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="p-4 border-b flex items-center justify-between">
          <h2 className="font-semibold">{t('historyTitle')}</h2>
          <span className="text-sm text-gray-500">
            {t('totalConfirmed')} : <strong className="text-green-700">{totalConfirmees} h</strong>
          </span>
        </div>
        {seances.length === 0 ? (
          <p className="p-4 text-sm text-gray-500">{t('noSessions')}</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-3 text-left">{t('colDate')}</th>
                <th className="p-3 text-left">{t('colCourse')}</th>
                <th className="p-3 text-left">{t('colDeclaredHours')}</th>
                <th className="p-3 text-left">{t('colValidatedHours')}</th>
                <th className="p-3 text-left">{t('colStatus')}</th>
                <th className="p-3 text-left">{t('colReason')}</th>
                <th className="p-3 text-center">{t('colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {seances.map((s) => (
                <tr key={s.id} className={`border-t ${s.horsEmploi ? 'bg-red-50' : ''}`}>
                  <td className="p-3">{s.date.toLocaleDateString()}</td>
                  <td className="p-3">
                    {s.cours ? (
                      <span className={s.horsEmploi ? 'text-red-700' : 'text-gray-700'}>
                        {s.cours.matiere.nom} — {s.cours.classe.nom}
                      </span>
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                    {s.horsEmploi && (
                      <span className="inline-block bg-red-100 text-red-800 px-2 py-0.5 rounded text-xs font-bold ml-2">
                        🚫 {t('offScheduleBadge')}
                      </span>
                    )}
                  </td>
                  <td className={`p-3 ${s.horsEmploi ? 'text-red-700 font-medium' : ''}`}>
                    {s.heuresDeclarees} h
                  </td>
                  <td className="p-3">
                    {s.heuresValidees != null ? `${s.heuresValidees} h` : '—'}
                  </td>
                  <td className="p-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statutBadge(s.statut)}`}>
                      {statutLabel(s.statut)}
                    </span>
                  </td>
                  <td className="p-3 text-xs text-red-600">{s.motifRejet ?? '—'}</td>
                  <td className="p-3 text-center">
                    {s.statut !== 'CONFIRMEE' ? (
                      <form action={supprimerSeance}>
                        <input type="hidden" name="id" value={s.id} />
                        <button
                          type="submit"
                          className="text-red-600 hover:text-red-800 hover:bg-red-50 px-2 py-1 rounded text-xs font-medium"
                        >
                          🗑️ {t('deleteShort')}
                        </button>
                      </form>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}