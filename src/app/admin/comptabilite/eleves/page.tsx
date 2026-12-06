import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getSession } from '@/lib/auth';
import { getConfig } from '@/lib/config';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { formatMontant } from '@/lib/currency';

export const dynamic = 'force-dynamic';

const MOIS = [
  'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DECEMBRE',
  'JANVIER', 'FEVRIER', 'MARS', 'AVRIL',
  'MAI', 'JUIN', 'JUILLET', 'AOUT',
] as const;

export default async function ComptabiliteElevesPage() {
  const t = await getTranslations('AdminComptaEleves');
  const session = await getSession();
  if (!session || (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN')) {
    redirect('/login');
  }

  const db = await getPrismaDynamic();
  const config = await getConfig();
  const annee = config.anneeScolaireCourante;
  const devise = (config as any).devise ?? 'DT';
  if (!annee) redirect('/admin/configuration');

  const inscriptions = await db.inscription.findMany({
    where: { anneeScolaire: annee },
    include: {
      etudiant: { select: { id: true, nom: true, prenom: true, email: true } },
    },
  });

  const eleveIds = inscriptions.map((i) => i.etudiant.id);
  const frais = await db.fraisScolarite.findMany({
    where: { eleveId: { in: eleveIds }, anneeScolaire: annee },
    include: { paiements: true },
  });
  const fraisParEleve = new Map(frais.map((f) => [f.eleveId, f]));

  const lignes = inscriptions.map((i) => {
    const f = fraisParEleve.get(i.etudiant.id);
    const paiements = f?.paiements ?? [];
    const totalPaye = paiements.reduce((s, p) => s + p.montant, 0);
    const moisPayes = new Set(paiements.map((p) => p.mois));
    const totalAttendu = f ? f.montantMensuel * 12 : 0;
    return {
      eleve: i.etudiant,
      fraisId: f?.id,
      montantMensuel: f?.montantMensuel ?? 0,
      moisPayes,
      reste: totalAttendu - totalPaye,
    };
  });

  const nbPayes = lignes.filter((l) => l.reste <= 0 && l.montantMensuel > 0).length;
  const nbImpayes = lignes.filter((l) => l.reste > 0).length;

  return (
    <div className="space-y-6">
      <Link href="/admin/comptabilite" className="text-sm text-blue-600 hover:underline">
        ← {t('backToAccounting')}
      </Link>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">👨‍🎓 {t('title')}</h1>
          <p className="text-sm text-gray-500">{t('schoolYear', { year: annee })}</p>
        </div>
        <Link
          href="/admin/comptabilite/frais"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm"
        >
          ⚙️ {t('manageFees')}
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl shadow-sm border">
          <p className="text-xs text-gray-500">{t('enrolledStudents')}</p>
          <p className="text-2xl font-bold">{lignes.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border">
          <p className="text-xs text-gray-500">{t('upToDate')}</p>
          <p className="text-2xl font-bold text-green-600">{nbPayes}</p>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border">
          <p className="text-xs text-gray-500">{t('overdue')}</p>
          <p className="text-2xl font-bold text-red-600">{nbImpayes}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
        {lignes.length === 0 ? (
          <p className="p-6 text-sm text-gray-500 text-center">{t('noStudents')}</p>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-2 text-left sticky left-0 bg-gray-50">{t('colStudent')}</th>
                <th className="p-2 text-center">{t('colMonthly')}</th>
                {MOIS.map((m) => (
                  <th key={m} className="p-2 text-center">{t(`month_${m.toLowerCase()}`)}</th>
                ))}
                <th className="p-2 text-center">{t('colRemaining')}</th>
                <th className="p-2 text-center">{t('colAction')}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.eleve.id} className="border-b hover:bg-gray-50">
                  <td className="p-2 font-medium sticky left-0 bg-white">
                    {l.eleve.prenom} {l.eleve.nom}
                  </td>
                  <td className="p-2 text-center">{formatMontant(l.montantMensuel, devise)}</td>
                  {MOIS.map((m) => (
                    <td key={m} className="p-2 text-center">
                      {l.moisPayes.has(m as any) ? '✅' : '❌'}
                    </td>
                  ))}
                  <td className={`p-2 text-center font-medium ${l.reste > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {formatMontant(l.reste, devise)}
                  </td>
                  <td className="p-2 text-center">
                    {l.fraisId ? (
                      <Link href={`/admin/comptabilite/paiements/${l.fraisId}`} className="text-blue-600 hover:underline">
                        💳
                      </Link>
                    ) : (
                      <Link href={`/admin/comptabilite/frais?eleveId=${l.eleve.id}`} className="text-amber-600 hover:underline">
                        ➕
                      </Link>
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