import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getSession } from '@/lib/auth';
import { getConfig } from '@/lib/config';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';

export const dynamic = 'force-dynamic';

async function creerFrais(formData: FormData) {
  'use server';
  const t = await getTranslations('AdminComptaFrais');
  const session = await getSession();
  if (!session || (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN')) {
    redirect('/login');
  }

  const eleveId = formData.get('eleveId') as string;
  const montantMensuel = parseFloat(formData.get('montantMensuel') as string);
  const description = formData.get('description') as string;

  if (!eleveId || isNaN(montantMensuel) || montantMensuel <= 0) return;

  const db = await getPrismaDynamic();
  const config = await getConfig();
  const anneeScolaire = config.anneeScolaireCourante;

  if (!anneeScolaire) {
    throw new Error(t('errorMissingYear'));
  }

  await db.fraisScolarite.upsert({
    where: { eleveId_anneeScolaire: { eleveId, anneeScolaire } },
    update: { montantMensuel, description: description || null },
    create: {
      eleveId,
      anneeScolaire,
      montantMensuel,
      description: description || null,
    },
  });

  revalidatePath('/admin/comptabilite');
  redirect('/admin/comptabilite');
}

export default async function FraisPage({
  searchParams,
}: {
  searchParams: Promise<{ eleveId?: string }>;
}) {
  const t = await getTranslations('AdminComptaFrais');
  const params = await searchParams;
  const session = await getSession();
  if (!session || (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN')) {
    redirect('/login');
  }

  const db = await getPrismaDynamic();
  const config = await getConfig();

  const eleves = await db.user.findMany({
    where: { role: 'ETUDIANT', actif: true },
    select: { id: true, nom: true, prenom: true, email: true },
    orderBy: { nom: 'asc' },
  });

  const fraisExistants = await db.fraisScolarite.findMany({
    where: { anneeScolaire: config.anneeScolaireCourante },
    select: { eleveId: true },
  });
  const elevesAvecFrais = new Set(fraisExistants.map((f) => f.eleveId));

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">⚙️ {t('title', { year: config.anneeScolaireCourante ?? '' })}</h1>

      <div className="bg-white p-6 rounded-xl shadow-sm border">
        <form action={creerFrais} className="space-y-3">
          <div>
            <label className="block text-sm text-gray-600 mb-1">{t('studentLabel')}</label>
            <select name="eleveId" defaultValue={params.eleveId ?? ''} required className="w-full border rounded-lg px-3 py-2 text-sm">
              <option value="">{t('selectStudent')}</option>
              {eleves.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.prenom} {e.nom} {elevesAvecFrais.has(e.id) ? t('alreadyDefined') : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">{t('monthlyAmountLabel')}</label>
            <input name="montantMensuel" type="number" step="0.01" min="0.01" required className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm text-gray-600 mb-1">{t('descriptionLabel')}</label>
            <input name="description" placeholder={t('descriptionPlaceholder')} className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm">
            {t('save')}
          </button>
        </form>
      </div>
    </div>
  );
}