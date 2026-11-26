/*
  Warnings:

  - A unique constraint covering the columns `[nom]` on the table `Niveau` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE INDEX "Classe_niveauId_idx" ON "Classe"("niveauId");

-- CreateIndex
CREATE INDEX "DemandeInscription_niveauDemandeId_idx" ON "DemandeInscription"("niveauDemandeId");

-- CreateIndex
CREATE UNIQUE INDEX "Niveau_nom_key" ON "Niveau"("nom");

-- CreateIndex
CREATE INDEX "Niveau_ordre_idx" ON "Niveau"("ordre");
