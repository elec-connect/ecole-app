import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getSession } from '@/lib/auth';
import { getConfig } from '@/lib/config';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { Resend } from 'resend';
import { getTranslations, getFormatter } from 'next-intl/server';

export const dynamic = 'force-dynamic';

const CAPACITE_MAX = 30;
const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'];

async function approuver(id: string) {
  'use server';
  const session = await getSession();
  if (!session || (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN')) {
    redirect('/login');
  }

  const t = await getTranslations('AdminDemandesInscription');
  const db = await getPrismaDynamic();
  const demande = await db.demandeInscription.findUnique({ where: { id } });

  if (!demande || demande.statut !== 'EN_ATTENTE') {
    redirect('/admin/demandes-inscription');
  }

  const config = await getConfig();
  const appUrl = (config as any).appUrl || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const anneeScolaire = config.anneeScolaireCourante;
  if (!anneeScolaire) {
    redirect('/admin/demandes-inscription?erreur=annee-manquante');
  }

  const niveaux = await db.niveau.findMany({
    where: { actif: true },
    orderBy: { ordre: 'asc' },
  });
  const niveauObj = niveaux.find((n) => n.code === demande.niveauDemande);
  const niveauCourt = niveauObj?.nom.split(' ')[0] || demande.niveauDemande;

  const classesDuNiveau = await db.classe.findMany({
    where: { niveau: demande.niveauDemande, anneeScolaire },
    include: { _count: { select: { inscriptions: true } } },
    orderBy: { nom: 'asc' },
  });

  let classe;

  if (classesDuNiveau.length === 0) {
    classe = await db.classe.create({
      data: {
        nom: `${niveauCourt} A`,
        niveau: demande.niveauDemande,
        niveauId: niveauObj?.id,
        anneeScolaire,
      },
      include: { _count: { select: { inscriptions: true } } },
    });
  } else {
    classe = classesDuNiveau.find((c) => c._count.inscriptions < CAPACITE_MAX);

    if (!classe) {
      const sectionsUtilisees = classesDuNiveau.map((c) => {
        const parts = c.nom.split(' ');
        return parts[parts.length - 1];
      });

      const sectionLibre = SECTIONS.find((s) => !sectionsUtilisees.includes(s));

      if (!sectionLibre) {
        redirect('/admin/demandes-inscription?erreur=classes-pleines');
      }

      classe = await db.classe.create({
        data: {
          nom: `${niveauCourt} ${sectionLibre}`,
          niveau: demande.niveauDemande,
          niveauId: niveauObj?.id,
          anneeScolaire,
        },
        include: { _count: { select: { inscriptions: true } } },
      });
    }
  }

  const mdpEleve = Math.random().toString(36).slice(-8) + 'A1!';
  const mdpParent = Math.random().toString(36).slice(-8) + 'A1!';
  const hashEleve = await bcrypt.hash(mdpEleve, 10);
  const hashParent = await bcrypt.hash(mdpParent, 10);

  try {
    await db.$transaction(async (tx) => {
      let parent = await tx.user.findUnique({ where: { email: demande.emailParent } });
      if (!parent) {
        parent = await tx.user.create({
          data: {
            email: demande.emailParent,
            motDePasse: hashParent,
            nom: demande.nomParent,
            prenom: demande.prenomParent,
            role: 'PARENT',
            actif: true,
          },
        });
      } else {
        parent = await tx.user.update({
          where: { id: parent.id },
          data: { actif: true },
        });
      }

      let etudiant = await tx.user.findUnique({ where: { email: demande.emailEleve } });
      if (!etudiant) {
        etudiant = await tx.user.create({
          data: {
            email: demande.emailEleve,
            motDePasse: hashEleve,
            nom: demande.nom,
            prenom: demande.prenom,
            role: 'ETUDIANT',
            actif: true,
            emailParent: demande.emailParent,
          },
        });
      } else {
        etudiant = await tx.user.update({
          where: { id: etudiant.id },
          data: {
            nom: demande.nom,
            prenom: demande.prenom,
            emailParent: demande.emailParent,
            actif: true,
          },
        });
      }

      const lienExistant = await tx.parentEleve.findUnique({
        where: { parentId_eleveId: { parentId: parent.id, eleveId: etudiant.id } },
      });
      if (!lienExistant) {
        await tx.parentEleve.create({
          data: { parentId: parent.id, eleveId: etudiant.id, relation: 'parent' },
        });
      }

      const inscriptionExistante = await tx.inscription.findFirst({
        where: {
          etudiantId: etudiant.id,
          classeId: classe!.id,
          anneeScolaire: classe!.anneeScolaire,
        },
      });
      if (!inscriptionExistante) {
        await tx.inscription.create({
          data: {
            etudiantId: etudiant.id,
            classeId: classe!.id,
            anneeScolaire: classe!.anneeScolaire,
          },
        });
      }

      await tx.demandeInscription.update({
        where: { id },
        data: {
          statut: 'APPROUVEE',
          etudiantId: etudiant.id,
          parentId: parent.id,
          niveauDemandeId: niveauObj?.id,
        },
      });
    });

    // Email traduit
    try {
      if (config.resendApiKey && config.emailFrom) {
        const resend = new Resend(config.resendApiKey);

        const emailHtml = `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #1e40af;">${t('emailTitle')}</h2>
            <p>${t('emailIntro', { prenom: demande.prenom, nom: demande.nom, classe: classe!.nom })}</p>

            <h3 style="color: #1e40af; margin-top: 24px;">👦 ${t('emailStudentSection')}</h3>
            <p>
              <strong>${t('emailEmailLabel')} :</strong> ${demande.emailEleve}<br/>
              <strong>${t('emailPasswordLabel')} :</strong> ${mdpEleve}
            </p>

            <h3 style="color: #1e40af; margin-top: 24px;">👨‍👩‍👦 ${t('emailParentSection')}</h3>
            <p>
              <strong>${t('emailEmailLabel')} :</strong> ${demande.emailParent}<br/>
              <strong>${t('emailPasswordLabel')} :</strong> ${mdpParent}
            </p>

            <p style="margin-top: 24px;">
              ${t('emailLoginHint', { url: `${appUrl}/login` })}
            </p>

            <div style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 16px; margin: 24px 0; border-radius: 8px;">
              <p style="margin: 0 0 8px 0; font-weight: bold; color: #92400e;">⚠️ ${t('emailActionTitle')}</p>
              <p style="margin: 0; color: #78350f;">${t('emailActionText')}</p>
              <p style="margin: 8px 0 0 0; color: #78350f;">${t('emailActionNote')}</p>
            </div>

            <p style="color: #6b7280; font-size: 14px; margin-top: 32px;">
              ${t('emailSignature')}
            </p>
          </div>
        `;

        await resend.emails.send({
          from: config.emailFrom,
          to: demande.emailParent,
          subject: t('emailSubject'),
          html: emailHtml,
        });
      }
    } catch (e) {
      console.error('[APPROBATION] Erreur email:', e);
    }

  } catch (e: any) {
    console.error('[APPROBATION] Erreur:', e);
    redirect('/admin/demandes-inscription?erreur=creation-compte');
  }

  revalidatePath('/admin/demandes-inscription');
  redirect('/admin/demandes-inscription?success=1');
}

async function rejeter(formData: FormData) {
  'use server';
  const session = await getSession();
  if (!session || (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN')) {
    redirect('/login');
  }

  const t = await getTranslations('AdminDemandesInscription');
  const id = formData.get('id') as string;
  const motif = (formData.get('motif') as string) || t('reasonNotSpecified');

  const db = await getPrismaDynamic();
  await db.demandeInscription.update({
    where: { id },
    data: { statut: 'REJETEE', motifRejet: motif },
  });

  revalidatePath('/admin/demandes-inscription');
  redirect('/admin/demandes-inscription');
}

export default async function AdminDemandesInscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; success?: string }>;
}) {
  const t = await getTranslations('AdminDemandesInscription');
  const format = await getFormatter();
  const params = await searchParams;

  const session = await getSession();
  if (!session || (session.role !== 'ADMIN' && session.role !== 'SUPER_ADMIN')) {
    redirect('/login');
  }

  const db = await getPrismaDynamic();

  const [demandes, niveaux] = await Promise.all([
    db.demandeInscription.findMany({
      where: { statut: 'EN_ATTENTE' },
      orderBy: { createdAt: 'desc' },
    }),
    db.niveau.findMany({
      where: { actif: true },
      orderBy: { ordre: 'asc' },
    }),
  ]);

  const niveauxMap = new Map(niveaux.map((n) => [n.code, n.nom]));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">📝 {t('title')}</h1>

      {params.success && (
        <div className="bg-green-50 border border-green-200 text-green-700 p-4 rounded-lg text-sm">
          ✅ {t('successMessage')}
        </div>
      )}

      {params.erreur === 'classes-pleines' && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg text-sm">
          ❌ {t('errorClassesFull')}{' '}
          <a href="/admin/classes" className="underline font-medium">{t('createClassLink')}</a>.
        </div>
      )}

      {params.erreur === 'creation-compte' && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg text-sm">
          ❌ {t('errorAccountCreation')}
        </div>
      )}

      {params.erreur === 'annee-manquante' && (
        <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-lg text-sm">
          ❌ {t('errorMissingYear')}{' '}
          <a href="/admin/configuration" className="underline">/admin/configuration</a>.
        </div>
      )}

      <p className="text-gray-500">{t('pendingCount', { count: demandes.length })}</p>

      {demandes.length === 0 ? (
        <div className="bg-white p-8 rounded-xl text-center text-gray-500">
          {t('noPending')}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="p-3 text-left">{t('colStudent')}</th>
                <th className="p-3 text-left">{t('colParent')}</th>
                <th className="p-3 text-left">{t('colLevel')}</th>
                <th className="p-3 text-left">{t('colDate')}</th>
                <th className="p-3 text-left">{t('colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {demandes.map((d) => (
                <tr key={d.id} className="border-b last:border-0">
                  <td className="p-3">
                    <div className="font-medium">{d.prenom} {d.nom}</div>
                    <div className="text-xs text-gray-500">{d.emailEleve}</div>
                  </td>
                  <td className="p-3">
                    <div className="font-medium">{d.prenomParent} {d.nomParent}</div>
                    <div className="text-xs text-gray-500">{d.emailParent}</div>
                    <div className="text-xs text-gray-400">{d.telephone}</div>
                  </td>
                  <td className="p-3">
                    {niveauxMap.get(d.niveauDemande) ?? d.niveauDemande}
                  </td>
                  <td className="p-3 text-gray-500">
                    {format.dateTime(new Date(d.createdAt), { dateStyle: 'short' })}
                  </td>
                  <td className="p-3">
                    <div className="flex gap-2 items-start">
                      <form action={approuver.bind(null, d.id)}>
                        <button className="bg-green-600 text-white px-3 py-1 rounded text-xs hover:bg-green-700">
                          ✅ {t('approve')}
                        </button>
                      </form>
                      <form action={rejeter} className="flex gap-1 items-center">
                        <input type="hidden" name="id" value={d.id} />
                        <input
                          name="motif"
                          placeholder={t('reasonPlaceholder')}
                          className="border rounded px-2 py-1 text-xs w-24"
                        />
                        <button className="bg-red-600 text-white px-3 py-1 rounded text-xs hover:bg-red-700">
                          ❌ {t('reject')}
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}