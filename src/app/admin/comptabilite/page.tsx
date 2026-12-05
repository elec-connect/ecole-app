import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { getConfig } from '@/lib/config';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export const dynamic = 'force-dynamic';

export default async function ComptabilitePage() {
  const t = await getTranslations('AdminComptabilite');
  const session = await getSession();
  if (!session || (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN')) {
    redirect('/login');
  }

  const config = await getConfig();
  const annee = config.anneeScolaireCourante ?? t('notConfigured');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">💰 {t('title', { year: annee })}</h1>
        <p className="text-sm text-gray-500 mt-1">{t('subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Link
          href="/admin/comptabilite/eleves"
          className="bg-white p-6 rounded-xl shadow-sm border-2 border-gray-100 hover:border-blue-400 hover:shadow-md transition group"
        >
          <div className="text-4xl mb-3">👨‍🎓</div>
          <h2 className="text-xl font-bold text-gray-900 group-hover:text-blue-700">
            {t('students')}
          </h2>
          <p className="text-sm text-gray-500 mt-1">{t('studentsDesc')}</p>
          <div className="mt-4 text-sm text-blue-600 font-medium">
            {t('manageStudents')} →
          </div>
        </Link>

        <Link
          href="/admin/comptabilite/professeurs"
          className="bg-white p-6 rounded-xl shadow-sm border-2 border-gray-100 hover:border-purple-400 hover:shadow-md transition group"
        >
          <div className="text-4xl mb-3">👨‍🏫</div>
          <h2 className="text-xl font-bold text-gray-900 group-hover:text-purple-700">
            {t('teachers')}
          </h2>
          <p className="text-sm text-gray-500 mt-1">{t('teachersDesc')}</p>
          <div className="mt-4 text-sm text-purple-600 font-medium">
            {t('manageTeachers')} →
          </div>
        </Link>
      </div>
    </div>
  );
}