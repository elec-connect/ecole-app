// src/lib/currency.ts

/**
 * Symboles monétaires qui se placent AVANT le montant (convention anglo-saxonne).
 * Pour tous les autres, la devise se place APRÈS le montant.
 */
const SYMBOLS_BEFORE = ['$', '£', '¥', '₹', '₽', '₩', '₪', '¢', '₺', '₴'];

export interface FormatMontantOptions {
  /** Nombre de décimales (par défaut : 0 si entier, 2 sinon) */
  decimals?: number;
  /** Forcer la position du symbole : 'before' ou 'after' */
  position?: 'before' | 'after';
  /** Caractère de séparation des milliers (par défaut : espace) */
  thousandsSeparator?: string;
  /** Caractère de séparation des décimales (par défaut : virgule) */
  decimalSeparator?: string;
}

/**
 * Formate un montant avec la devise configurée.
 * Le symbole est affiché TEL QUEL, sans traduction (identique dans toutes les langues).
 *
 * @example formatMontant(1500, 'DT')   → "1500 DT"
 * @example formatMontant(1500, '€')    → "1500 €"
 * @example formatMontant(1500, '$')    → "$1500"
 * @example formatMontant(1500, 'SAR')  → "1500 SAR"
 * @example formatMontant(1500, 'د.ت')  → "1500 د.ت"
 * @example formatMontant(1500.5, 'EUR') → "1500,50 EUR"
 */
export function formatMontant(
  montant: number | null | undefined,
  devise: string = 'DT',
  options?: FormatMontantOptions
): string {
  if (montant === null || montant === undefined || isNaN(montant)) {
    return '—';
  }

  const sepThousands = options?.thousandsSeparator ?? ' ';
  const sepDecimal = options?.decimalSeparator ?? ',';

  // Détermine les décimales
  const decimals =
    options?.decimals !== undefined
      ? options.decimals
      : montant % 1 === 0
        ? 0
        : 2;

  // Formatage manuel pour gérer les séparateurs personnalisés
  const [intPart, decPart] = montant.toFixed(decimals).split('.');
  const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sepThousands);
  const formatted = decPart ? `${intFormatted}${sepDecimal}${decPart}` : intFormatted;

  // Position du symbole
  const autoPosition = SYMBOLS_BEFORE.includes(devise) ? 'before' : 'after';
  const position = options?.position ?? autoPosition;

  return position === 'before'
    ? `${devise}${formatted}`
    : `${formatted} ${devise}`;
}

/**
 * Variante : montant formaté avec devise entre parenthèses (ex: pour les tableaux compacts)
 * @example formatMontantCompact(1500, 'DT') → "1500 (DT)"
 */
export function formatMontantCompact(
  montant: number | null | undefined,
  devise: string = 'DT'
): string {
  if (montant === null || montant === undefined || isNaN(montant)) return '—';
  const formatted = montant % 1 === 0 ? montant.toFixed(0) : montant.toFixed(2);
  return `${formatted} (${devise})`;
}

/**
 * Variante : sans espace entre montant et devise (utile dans les colonnes étroites)
 * @example formatMontantCompact2(1500, 'DT') → "1500DT"
 */
export function formatMontantSansEspace(
  montant: number | null | undefined,
  devise: string = 'DT'
): string {
  if (montant === null || montant === undefined || isNaN(montant)) return '—';
  const formatted = montant % 1 === 0 ? montant.toFixed(0) : montant.toFixed(2);
  return `${formatted}${devise}`;
}

/**
 * Retourne juste le symbole (utile pour les en-têtes de colonnes)
 * @example getSymbole('€') → "€"
 */
export function getSymbole(devise: string = 'DT'): string {
  return devise;
}