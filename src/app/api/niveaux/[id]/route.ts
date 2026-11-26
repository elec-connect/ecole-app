import { NextResponse } from 'next/server';
import { getPrismaDynamic } from '@/lib/prisma-dynamic';
import { withAdminOrSuper } from '@/lib/api-helpers';

// ⭐ Helper pour extraire l'id depuis l'URL
// Ex: /api/niveaux/cm123abc → "cm123abc"
function getIdFromUrl(req: Request): string | null {
  const url = new URL(req.url);
  const parts = url.pathname.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? null;
}

// ============================================================
// GET /api/niveaux/[id]
// ============================================================
export const GET = withAdminOrSuper(async (req) => {
  try {
    const id = getIdFromUrl(req);
    if (!id) {
      return NextResponse.json({ erreur: 'ID manquant' }, { status: 400 });
    }

    const db = await getPrismaDynamic();
    const niveau = await db.niveau.findUnique({
      where: { id },
      include: {
        _count: { select: { classes: true, demandes: true } },
      },
    });

    if (!niveau) {
      return NextResponse.json({ erreur: 'Introuvable' }, { status: 404 });
    }

    return NextResponse.json(niveau);
  } catch (e) {
    console.error('[api/niveaux/[id]] Erreur GET:', e);
    return NextResponse.json({ erreur: 'Erreur serveur' }, { status: 500 });
  }
});

// ============================================================
// PUT /api/niveaux/[id]
// ============================================================
export const PUT = withAdminOrSuper(async (req) => {
  try {
    const id = getIdFromUrl(req);
    if (!id) {
      return NextResponse.json({ erreur: 'ID manquant' }, { status: 400 });
    }

    const { nom, ordre, actif } = await req.json();
    const db = await getPrismaDynamic();

    // Validation
    if (nom !== undefined) {
      if (typeof nom !== 'string' || nom.trim().length < 2) {
        return NextResponse.json(
          { erreur: 'nom doit contenir au moins 2 caractères' },
          { status: 400 }
        );
      }
    }
    if (ordre !== undefined && typeof ordre !== 'number') {
      return NextResponse.json(
        { erreur: 'ordre doit être un nombre' },
        { status: 400 }
      );
    }
    if (actif !== undefined && typeof actif !== 'boolean') {
      return NextResponse.json(
        { erreur: 'actif doit être un booléen' },
        { status: 400 }
      );
    }

    // Vérifier existence
    const existant = await db.niveau.findUnique({ where: { id } });
    if (!existant) {
      return NextResponse.json({ erreur: 'Introuvable' }, { status: 404 });
    }

    // Vérifier unicité du nom
    if (nom && nom !== existant.nom) {
      const nomExistant = await db.niveau.findFirst({
        where: { nom, id: { not: id } },
      });
      if (nomExistant) {
        return NextResponse.json(
          { erreur: 'Ce nom est déjà utilisé par un autre niveau' },
          { status: 409 }
        );
      }
    }

    // Mise à jour
    const niveau = await db.niveau.update({
      where: { id },
      data: {
        ...(nom && { nom: nom.trim() }),
        ...(ordre !== undefined && { ordre }),
        ...(actif !== undefined && { actif }),
      },
    });

    return NextResponse.json(niveau);
  } catch (e) {
    console.error('[api/niveaux/[id]] Erreur PUT:', e);
    return NextResponse.json({ erreur: 'Erreur serveur' }, { status: 500 });
  }
});

// ============================================================
// DELETE /api/niveaux/[id]
// ============================================================
export const DELETE = withAdminOrSuper(async (req) => {
  try {
    const id = getIdFromUrl(req);
    if (!id) {
      return NextResponse.json({ erreur: 'ID manquant' }, { status: 400 });
    }

    const url = new URL(req.url);
    const soft = url.searchParams.get('soft') === 'true';
    const db = await getPrismaDynamic();

    const niveau = await db.niveau.findUnique({
      where: { id },
      include: {
        _count: { select: { classes: true, demandes: true } },
      },
    });

    if (!niveau) {
      return NextResponse.json({ erreur: 'Introuvable' }, { status: 404 });
    }

    const totalRefs = niveau._count.classes + niveau._count.demandes;

    if (totalRefs > 0) {
      if (soft) {
        await db.niveau.update({
          where: { id },
          data: { actif: false },
        });
        return NextResponse.json({
          ok: true,
          soft: true,
          message: `Niveau désactivé (${niveau._count.classes} classe(s) et ${niveau._count.demandes} demande(s) y sont liées).`,
        });
      }
      return NextResponse.json(
        {
          erreur: `Impossible de supprimer : ${niveau._count.classes} classe(s) et ${niveau._count.demandes} demande(s) utilisent ce niveau. Utilisez ?soft=true pour le désactiver.`,
        },
        { status: 409 }
      );
    }

    await db.niveau.delete({ where: { id } });
    return NextResponse.json({ ok: true, soft: false, deleted: niveau });
  } catch (e) {
    console.error('[api/niveaux/[id]] Erreur DELETE:', e);
    return NextResponse.json({ erreur: 'Erreur serveur' }, { status: 500 });
  }
});