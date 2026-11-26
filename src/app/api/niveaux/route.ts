import { NextResponse } from 'next/server';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { withAdminOrSuper } from '@/lib/api-helpers';

// ============================================================
// GET /api/niveaux
// ⚠️ PUBLIC : doit rester accessible sans authentification
// (utilisé par /inscription qui est public)
// ============================================================
export async function GET() {
  try {
    const db = await getPrismaDynamic();
    const niveaux = await db.niveau.findMany({
      where: { actif: true },
      orderBy: { ordre: 'asc' },
      select: {
        id: true,
        code: true,
        nom: true,
        ordre: true,
      },
    });
    return NextResponse.json(niveaux);
  } catch (e) {
    console.error('[api/niveaux] Erreur GET:', e);
    return NextResponse.json(
      { erreur: 'Impossible de charger les niveaux' },
      { status: 500 }
    );
  }
}

// ============================================================
// POST /api/niveaux
// 🔒 ADMIN ou SUPER_ADMIN uniquement
// ============================================================
export const POST = withAdminOrSuper(async (req) => {
  try {
    const { nom, code, ordre, actif } = await req.json();

    // Validation des champs obligatoires
    if (!nom || !code) {
      return NextResponse.json(
        { erreur: 'nom et code requis' },
        { status: 400 }
      );
    }

    // Validation du format du code
    if (!/^[a-z0-9_]+$/.test(code)) {
      return NextResponse.json(
        {
          erreur:
            'Le code doit contenir uniquement des minuscules, chiffres et underscores (ex: "7eme", "1ere_primaire")',
        },
        { status: 400 }
      );
    }

    const db = await getPrismaDynamic();

    // Vérifier l'unicité (code ET nom)
    const existant = await db.niveau.findFirst({
      where: { OR: [{ code }, { nom }] },
    });
    if (existant) {
      return NextResponse.json(
        {
          erreur:
            existant.code === code
              ? 'Ce code existe déjà'
              : 'Ce nom existe déjà',
        },
        { status: 409 }
      );
    }

    // Création
    const niveau = await db.niveau.create({
      data: {
        nom,
        code,
        ordre: typeof ordre === 'number' ? ordre : 0,
        actif: typeof actif === 'boolean' ? actif : true,
      },
    });

    return NextResponse.json(niveau, { status: 201 });
  } catch (e) {
    console.error('[api/niveaux] Erreur POST:', e);
    return NextResponse.json({ erreur: 'Erreur serveur' }, { status: 500 });
  }
});