/** Convertit « 8,50 » ou « 8.5 » en centimes ; vide → null ; invalide ou négatif → NaN. */
export function eurosToCents(v: string | number | undefined | null): number | null {
  if (v === undefined || v === null) return null;
  const s = String(v).replace(/\s|€/g, "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
}

/** Centimes → « 8,50 » pour un champ de saisie. */
export const centsToInput = (c: number | null | undefined) => (c === null || c === undefined ? "" : (c / 100).toFixed(2).replace(".", ",").replace(/,00$/, ""));
