import { getSession } from '@/lib/auth';
import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { calculerBulletin, verifierAccesParent } from '@/lib/bulletin';
import { BulletinComplet } from '@/components/bulletin/BulletinComplet';

export default async function ParentBulletinPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const t = await getTranslations('ParentBulletin');

  const session = await getSession();
  if (!session || session.role !== 'PARENT') redirect('/login');

  const { id } = await params;

  const aAcces = await verifierAccesParent(session.id, id);
  if (!aAcces) notFound();

  const data = await calculerBulletin(id);

  if (!data.classe) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/parent/dashboard" className="text-sm text-blue-600 hover:underline">
          ← {t('back')}
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {t('title', { prenom: data.eleve.prenom, nom: data.eleve.nom })}
          </h1>
          <p className="text-gray-500 mt-1">{t('noClassAssigned')}</p>
        </div>

        <div className="bg-orange-50 border border-orange-200 rounded-xl p-6">
          <div className="flex items-start gap-3">
            <span className="text-2xl">⚠️</span>
            <div>
              <h2 className="text-lg font-semibold text-orange-900">{t('noClassAssigned')}</h2>
              <p className="text-sm text-orange-700 mt-1">{t('noClassDesc')}</p>
              <p className="text-xs text-orange-600 mt-2">
                {t('studentLabel')} : {data.eleve.prenom} {data.eleve.nom} ({data.eleve.email})
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="font-semibold text-gray-900 mb-4">{t('quickAccess')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Link href={`/parent/enfant/${id}/notes`} className="p-4 bg-blue-50 rounded-lg hover:bg-blue-100 transition">
              <p className="font-medium text-blue-900">📝 {t('notes')}</p>
              <p className="text-xs text-blue-700 mt-1">{t('viewNotes')}</p>
            </Link>
            <Link href={`/parent/enfant/${id}/absences`} className="p-4 bg-orange-50 rounded-lg hover:bg-orange-100 transition">
              <p className="font-medium text-orange-900">📅 {t('absences')}</p>
              <p className="text-xs text-orange-700 mt-1">{t('viewAbsences')}</p>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <Link href="/parent/dashboard" className="text-sm text-blue-600 hover:underline print:hidden">
        ← {t('back')}
      </Link>
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          {t('title', { prenom: data.eleve.prenom, nom: data.eleve.nom })}
        </h1>
        <p className="text-gray-500 mt-1">
          {data.classe.nom} — {data.classe.anneeScolaire}
        </p>
      </div>
      <BulletinComplet data={data} etudiantId={id} anneeScolaire={data.classe.anneeScolaire} />
    </div>
  );
}