import { NextResponse } from 'next/server';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { getSession } from '@/lib/auth';
import { getConfig } from '@/lib/config';

const SECTIONS = ['A', 'B', 'C', 'D', 'E'];

export async function POST() {
  const session = await getSession();
  if (!session || session.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ erreur: 'Action réservée au Super Administrateur.' }, { status: 401 });
  }

  const db = await getPrismaDynamic();
  const config = await getConfig();
  const anneeScolaire = config.anneeScolaireCourante;

  if (!anneeScolaire) {
    return NextResponse.json({ erreur: 'Année scolaire non configurée.' }, { status: 400 });
  }

  // ⭐ Charger les niveaux depuis la base (dynamique)
  const niveaux = await db.niveau.findMany({
    where: { actif: true },
    orderBy: { ordre: 'asc' },
  });

  if (niveaux.length === 0) {
    return NextResponse.json(
      { erreur: 'Aucun niveau actif en base. Ajoutez des niveaux dans /admin/niveaux.' },
      { status: 400 }
    );
  }

  let nbCreees = 0;
  let nbExistantes = 0;

  for (const niveau of niveaux) {
    // ⭐ Utiliser niveau.nom (libellé) pour le nom de classe, et niveau.code pour le champ legacy
    const niveauLabel = niveau.nom.split(' ')[0]; // ex: "7ème" depuis "7ème année"

    for (const section of SECTIONS) {
      const nom = `${niveauLabel} ${section}`; // ex: "7ème A"

      // Vérifier si la classe existe déjà (par nom + année)
      const existante = await db.classe.findFirst({
        where: { nom, anneeScolaire },
      });

      if (existante) {
        // ⭐ Si elle existe sans niveauId, on le met à jour
        if (!existante.niveauId) {
          await db.classe.update({
            where: { id: existante.id },
            data: { niveauId: niveau.id },
          });
        }
        nbExistantes++;
      } else {
        await db.classe.create({
          data: {
            nom,
            niveau: niveau.code,   // legacy : code du niveau
            niveauId: niveau.id,   // FK vers Niveau
            anneeScolaire,
          },
        });
        nbCreees++;
      }
    }
  }

  return NextResponse.json({
    ok: true,
    nbCreees,
    nbExistantes,
    message: `${nbCreees} classe(s) créée(s), ${nbExistantes} déjà existante(s).`,
  });
}