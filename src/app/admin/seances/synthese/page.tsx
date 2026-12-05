import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getSession } from '@/lib/auth';
import { getConfig } from '@/lib/config';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Fragment } from 'react';
import { getTranslations } from 'next-intl/server';

export const dynamic = 'force-dynamic';

const MOIS = [
  'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DECEMBRE',
  'JANVIER', 'FEVRIER', 'MARS', 'AVRIL',
  'MAI', 'JUIN', 'JUILLET', 'AOUT',
] as const;

const MOIS_LABELS: Record<string, string> = {
  SEPTEMBRE: 'Sep', OCTOBRE: 'Oct', NOVEMBRE: 'Nov', DECEMBRE: 'Déc',
  JANVIER: 'Jan', FEVRIER: 'Fév', MARS: 'Mar', AVRIL: 'Avr',
  MAI: 'Mai', JUIN: 'Juin', JUILLET: 'Juil', AOUT: 'Août',
};

function moisScolaireDepuisDate(date: Date): (typeof MOIS)[number] {
  const moisCalendaire = date.getMonth();
  const idx = (moisCalendaire + 4) % 12;
  return MOIS[idx];
}

export default async function SyntheseSeancesPage() {
  const t = await getTranslations('AdminSynthese');
  const session = await getSession();
  if (!session || (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN')) {
    redirect('/login');
  }

  const db = await getPrismaDynamic();
  const config = await getConfig();
  const annee = config.anneeScolaireCourante;
  if (!annee) redirect('/admin/configuration');

  const [anneeDebut, anneeFin] = annee.split('-').map((s) => parseInt(s, 10));
  const dateDebut = new Date(anneeDebut, 8, 1);
  const dateFin = new Date(anneeFin, 7, 31, 23, 59, 59);

  const professeurs = await db.user.findMany({
    where: { role: 'PROFESSEUR', actif: true },
    select: { id: true, nom: true, prenom: true, email: true },
    orderBy: { nom: 'asc' },
  });

  const seances = await db.seanceTravail.findMany({
    where: { date: { gte: dateDebut, lte: dateFin } },
    select: {
      professeurId: true,
      date: true,
      heuresDeclarees: true,
      heuresValidees: true,
      statut: true,
    },
  });

  const paies = await db.paieProfesseur.findMany({
    where: { tarif: { anneeScolaire: annee } },
    select: {
      mois: true,
      heuresTravaillees: true,
      montant: true,
      tarif: { select: { professeurId: true } },
    },
  });

  type MoisStats = {
    declarees: number;
    confirmees: number;
    payees: number;
    montantPaye: number;
    nbSeances: number;
    nbEnAttente: number;
    nbRejetees: number;
  };

  const statsParProf = new Map<string, Map<string, MoisStats>>();
  for (const prof of professeurs) statsParProf.set(prof.id, new Map());

  for (const s of seances) {
    const mois = moisScolaireDepuisDate(s.date);
    const profMap = statsParProf.get(s.professeurId);
    if (!profMap) continue;

    if (!profMap.has(mois)) {
      profMap.set(mois, { declarees: 0, confirmees: 0, payees: 0, montantPaye: 0, nbSeances: 0, nbEnAttente: 0, nbRejetees: 0 });
    }
    const m = profMap.get(mois)!;
    m.declarees += s.heuresDeclarees;
    m.nbSeances += 1;
    if (s.statut === 'CONFIRMEE') m.confirmees += s.heuresValidees ?? 0;
    else if (s.statut === 'EN_ATTENTE') m.nbEnAttente += 1;
    else if (s.statut === 'REJETEE') m.nbRejetees += 1;
  }

  for (const p of paies) {
    const profMap = statsParProf.get(p.tarif.professeurId);
    if (!profMap) continue;
    const mois = p.mois as string;
    if (!profMap.has(mois)) {
      profMap.set(mois, { declarees: 0, confirmees: 0, payees: 0, montantPaye: 0, nbSeances: 0, nbEnAttente: 0, nbRejetees: 0 });
    }
    const m = profMap.get(mois)!;
    m.payees += p.heuresTravaillees;
    m.montantPaye += p.montant;
  }

  let totalGlobalDeclarees = 0;
  let totalGlobalConfirmees = 0;
  let totalGlobalPayees = 0;
  let totalGlobalMontant = 0;
  for (const profMap of statsParProf.values()) {
    for (const m of profMap.values()) {
      totalGlobalDeclarees += m.declarees;
      totalGlobalConfirmees += m.confirmees;
      totalGlobalPayees += m.payees;
      totalGlobalMontant += m.montantPaye;
    }
  }

  const lignes = professeurs.map((prof) => {
    const profMap = statsParProf.get(prof.id)!;
    const moisData = MOIS.map((m) => {
      const s = profMap.get(m);
      return {
        mois: m,
        declarees: s?.declarees ?? 0,
        confirmees: s?.confirmees ?? 0,
        payees: s?.payees ?? 0,
        montantPaye: s?.montantPaye ?? 0,
        nbEnAttente: s?.nbEnAttente ?? 0,
        nbRejetees: s?.nbRejetees ?? 0,
      };
    });

    const totaux = moisData.reduce(
      (acc, m) => ({
        declarees: acc.declarees + m.declarees,
        confirmees: acc.confirmees + m.confirmees,
        payees: acc.payees + m.payees,
        montantPaye: acc.montantPaye + m.montantPaye,
      }),
      { declarees: 0, confirmees: 0, payees: 0, montantPaye: 0 }
    );

    return { prof, moisData, totaux };
  });

  const ecartColor = (confirmees: number, payees: number) => {
    const diff = confirmees - payees;
    if (Math.abs(diff) < 0.01) return 'text-gray-500';
    if (diff > 0) return 'text-amber-600 font-semibold';
    return 'text-red-600 font-semibold';
  };

  const ecartLabel = (confirmees: number, payees: number) => {
    const diff = confirmees - payees;
    if (Math.abs(diff) < 0.01) return '—';
    if (diff > 0) return t('toPay', { hours: diff.toFixed(1) });
    return t('overpaid', { hours: Math.abs(diff).toFixed(1) });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">📊 {t('title', { year: annee })}</h1>
          <p className="text-sm text-gray-500">{t('subtitle')}</p>
        </div>
        <Link href="/admin/seances" className="text-sm text-blue-600 hover:underline">
          ← {t('backToSessions')}
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl shadow-sm border">
          <p className="text-xs text-gray-500">{t('declaredHours')}</p>
          <p className="text-2xl font-bold">{totalGlobalDeclarees.toFixed(0)} h</p>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border">
          <p className="text-xs text-gray-500">{t('confirmedHours')}</p>
          <p className="text-2xl font-bold text-green-600">{totalGlobalConfirmees.toFixed(0)} h</p>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border">
          <p className="text-xs text-gray-500">{t('paidHours')}</p>
          <p className="text-2xl font-bold text-purple-600">{totalGlobalPayees.toFixed(0)} h</p>
        </div>
        <div className="bg-white p-4 rounded-xl shadow-sm border">
          <p className="text-xs text-gray-500">{t('payroll')}</p>
          <p className="text-2xl font-bold text-blue-700">{totalGlobalMontant.toFixed(0)} DT</p>
        </div>
      </div>

      {professeurs.length === 0 ? (
        <div className="bg-white p-8 rounded-xl text-center text-gray-500">{t('noActiveTeachers')}</div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-2 text-left sticky left-0 bg-gray-50">{t('colTeacher')}</th>
                {MOIS.map((m) => (
                  <th key={m} className="p-2 text-center">{MOIS_LABELS[m]}</th>
                ))}
                <th className="p-2 text-center bg-gray-100">{t('colTotal')}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map(({ prof, moisData, totaux }) => (
                <Fragment key={prof.id}>
                  <tr className="border-t">
                    <td className="p-2 font-medium sticky left-0 bg-white">
                      {prof.prenom} {prof.nom}
                      <div className="text-xs font-normal text-gray-400">{t('declared')}</div>
                    </td>
                    {moisData.map((m) => (
                      <td key={m.mois} className="p-2 text-center text-gray-600">
                        {m.declarees > 0 ? `${m.declarees} h` : '—'}
                        {m.nbEnAttente > 0 && (<div className="text-xs text-amber-600">⏳ {m.nbEnAttente}</div>)}
                      </td>
                    ))}
                    <td className="p-2 text-center font-bold bg-gray-50">{totaux.declarees} h</td>
                  </tr>

                  <tr>
                    <td className="p-2 font-medium sticky left-0 bg-white">
                      <span className="text-green-700">{t('confirmed')}</span>
                    </td>
                    {moisData.map((m) => (
                      <td key={m.mois} className="p-2 text-center text-green-700">
                        {m.confirmees > 0 ? `${m.confirmees} h` : '—'}
                      </td>
                    ))}
                    <td className="p-2 text-center font-bold text-green-700 bg-gray-50">{totaux.confirmees} h</td>
                  </tr>

                  <tr className="border-b-2">
                    <td className="p-2 font-medium sticky left-0 bg-white">
                      <span className="text-purple-700">{t('paid')}</span>
                    </td>
                    {moisData.map((m) => {
                      const ecart = m.confirmees - m.payees;
                      const showEcart = Math.abs(ecart) >= 0.01;
                      return (
                        <td key={m.mois} className="p-2 text-center">
                          <div className="text-purple-700">{m.payees > 0 ? `${m.payees} h` : '—'}</div>
                          {showEcart && (<div className={`text-xs ${ecartColor(m.confirmees, m.payees)}`}>{ecartLabel(m.confirmees, m.payees)}</div>)}
                          {m.montantPaye > 0 && (<div className="text-xs text-gray-400">{m.montantPaye.toFixed(0)} DT</div>)}
                        </td>
                      );
                    })}
                    <td className="p-2 text-center bg-gray-50">
                      <div className="font-bold text-purple-700">{totaux.payees} h</div>
                      <div className="text-xs text-gray-500">{totaux.montantPaye.toFixed(0)} DT</div>
                      {Math.abs(totaux.confirmees - totaux.payees) >= 0.01 && (
                        <div className={`text-xs ${ecartColor(totaux.confirmees, totaux.payees)}`}>{ecartLabel(totaux.confirmees, totaux.payees)}</div>
                      )}
                    </td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-white p-4 rounded-xl shadow-sm border text-xs text-gray-600 space-y-1">
        <p className="font-semibold text-sm mb-2">📖 {t('legendTitle')}</p>
        <p><strong>{t('declared')}</strong> : {t('legendDeclared')}</p>
        <p><strong>{t('confirmed')}</strong> : {t('legendConfirmed')}</p>
        <p><strong>{t('paid')}</strong> : {t('legendPaid')}</p>
        <p><span className="text-amber-600 font-semibold">{t('legendToPay')}</span> : {t('legendToPayDesc')}</p>
        <p><span className="text-red-600 font-semibold">{t('legendOverpaid')}</span> : {t('legendOverpaidDesc')}</p>
        <p><span className="text-amber-600">⏳ N</span> : {t('legendPending')}</p>
      </div>
    </div>
  );
}