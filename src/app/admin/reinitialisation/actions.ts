'use server';

import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getSession } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { getTranslations } from 'next-intl/server';

export async function reinitialiserAnneeScolaire(anneeASupprimer: string) {
  const t = await getTranslations('AdminReinitialisation');

  const session = await getSession();
  if (!session || session.role !== 'SUPER_ADMIN') {
    return { erreur: t('errorSuperAdminOnly') };
  }

  if (!anneeASupprimer) {
    return { erreur: t('errorSelectYear') };
  }

  const db = await getPrismaDynamic();

  try {
    const classes = await db.classe.findMany({
      where: { anneeScolaire: anneeASupprimer },
      include: {
        inscriptions: {
          include: {
            etudiant: { select: { id: true, nom: true, prenom: true, email: true } },
          },
        },
        cours: {
          include: {
            matiere: { select: { nom: true, coefficient: true } },
            professeur: { select: { id: true, nom: true, prenom: true, email: true } },
            salle: { select: { nom: true } },
          },
        },
        volumes: { include: { matiere: { select: { nom: true } } } },
      },
    });

    const professeurs = await db.user.findMany({
      where: { role: 'PROFESSEUR', actif: true },
      select: { id: true, nom: true, prenom: true, email: true },
    });

    const fraisScolarite = await db.fraisScolarite.findMany({
      where: { anneeScolaire: anneeASupprimer },
      include: {
        eleve: { select: { id: true, nom: true, prenom: true, email: true } },
        paiements: { orderBy: { datePaiement: 'asc' } },
      },
    });

    const tarifsProfesseurs = await db.tarifProfesseur.findMany({
      where: { anneeScolaire: anneeASupprimer },
      include: {
        professeur: { select: { id: true, nom: true, prenom: true, email: true } },
        paiements: { orderBy: { datePaiement: 'asc' } },
      },
    });

    const nbEleves = classes.reduce((acc, c) => acc + c.inscriptions.length, 0);
    const nbCours = classes.reduce((acc, c) => acc + c.cours.length, 0);
    const coursIds = classes.flatMap((c) => c.cours.map((co) => co.id));
    const nbNotes = await db.note.count({
      where: { evaluation: { coursId: { in: coursIds } } },
    });

    await db.archive.create({
      data: {
        anneeScolaire: anneeASupprimer,
        nom: `Archive complète ${anneeASupprimer}`,
        type: 'complet',
        format: 'json',
        contenu: JSON.stringify({
          dateArchivage: new Date().toISOString(),
          anneeScolaire: anneeASupprimer,
          classes, professeurs, fraisScolarite, tarifsProfesseurs,
          statistiques: { nbClasses: classes.length, nbEleves, nbCours, nbNotes },
        }),
        nbEleves, nbNotes, nbClasses: classes.length,
        createdById: session.id,
      },
    });

    await db.$transaction(async (tx) => {
      await tx.note.deleteMany({ where: { evaluation: { coursId: { in: coursIds } } } });
      await tx.evaluation.deleteMany({ where: { coursId: { in: coursIds } } });
      await tx.presence.deleteMany({ where: { coursId: { in: coursIds } } });
      await tx.devoir.deleteMany({ where: { coursId: { in: coursIds } } });
      await tx.cours.deleteMany({ where: { classe: { anneeScolaire: anneeASupprimer } } });
      await tx.volumeHoraire.deleteMany({ where: { classe: { anneeScolaire: anneeASupprimer } } });
      await tx.inscription.deleteMany({ where: { anneeScolaire: anneeASupprimer } });
      await tx.paiement.deleteMany({ where: { frais: { anneeScolaire: anneeASupprimer } } });
      await tx.fraisScolarite.deleteMany({ where: { anneeScolaire: anneeASupprimer } });
      await tx.paieProfesseur.deleteMany({ where: { tarif: { anneeScolaire: anneeASupprimer } } });
      await tx.tarifProfesseur.deleteMany({ where: { anneeScolaire: anneeASupprimer } });
      await tx.classe.deleteMany({ where: { anneeScolaire: anneeASupprimer } });
      await tx.user.updateMany({ where: { role: 'PROFESSEUR' }, data: { actif: false } });
      await tx.user.updateMany({ where: { role: 'ETUDIANT' }, data: { actif: false } });
    }, { timeout: 60000 });

    revalidatePath('/admin/archives');
    revalidatePath('/admin/classes');
    revalidatePath('/admin/reinitialisation');
    revalidatePath('/admin/comptabilite');
    revalidatePath('/admin/utilisateurs');

    return { succes: t('successReset', { year: anneeASupprimer }) };
  } catch (error: any) {
    console.error('[REINITIALISATION] Erreur:', error);
    return { erreur: error.message || t('errorReset') };
  }
}