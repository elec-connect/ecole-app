-- AlterTable
ALTER TABLE "Classe" ADD COLUMN     "niveauId" TEXT;

-- AlterTable
ALTER TABLE "DemandeInscription" ADD COLUMN     "niveauDemandeId" TEXT;

-- CreateTable
CREATE TABLE "Niveau" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Niveau_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Niveau_code_key" ON "Niveau"("code");

-- CreateIndex
CREATE INDEX "Niveau_actif_ordre_idx" ON "Niveau"("actif", "ordre");

-- AddForeignKey
ALTER TABLE "Classe" ADD CONSTRAINT "Classe_niveauId_fkey" FOREIGN KEY ("niveauId") REFERENCES "Niveau"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DemandeInscription" ADD CONSTRAINT "DemandeInscription_niveauDemandeId_fkey" FOREIGN KEY ("niveauDemandeId") REFERENCES "Niveau"("id") ON DELETE SET NULL ON UPDATE CASCADE;
