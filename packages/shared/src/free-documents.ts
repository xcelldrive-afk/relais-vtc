/** Devis et factures libres du chauffeur : prix saisis TTC, en centimes ; quantités en centièmes. Même calcul que la base (0094). */
export type FreeLine = { label: string; qty: number; unit: number; vat: number };
export type VatShare = { vat: number; htCents: number; vatCents: number; ttcCents: number };
export type FreeTotals = { htCents: number; vatCents: number; ttcCents: number; shares: VatShare[] };

/** Arrondi au plus proche, le demi s'éloignant de zéro (comme PostgreSQL). */
const round = (n: number) => Math.sign(n) * Math.round(Math.abs(n));

export const lineTotal = (l: Pick<FreeLine, "qty" | "unit">): number => round((l.qty * l.unit) / 100);

export function freeTotals(lines: FreeLine[]): FreeTotals {
  const byRate = new Map<number, number>();
  for (const l of lines) byRate.set(l.vat, (byRate.get(l.vat) ?? 0) + lineTotal(l));
  const shares = [...byRate].sort(([a], [b]) => a - b).map(([vat, ttcCents]) => {
    const htCents = round((ttcCents * 10000) / (10000 + vat));
    return { vat, htCents, vatCents: ttcCents - htCents, ttcCents };
  });
  const sum = (k: "htCents" | "vatCents" | "ttcCents") => shares.reduce((t, s) => t + s[k], 0);
  return { htCents: sum("htCents"), vatCents: sum("vatCents"), ttcCents: sum("ttcCents"), shares };
}

/** « 12,50 », « 1 250 » ou « -10 » en centièmes ; null si ce n'est pas un nombre à deux décimales au plus. */
export function parseHundredths(v: string): number | null {
  const s = v.replace(/[\s\u00a0\u202f€]/g, "").replace(",", ".");
  if (!/^-?\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  const n = Math.round(Number(s) * 100);
  return Object.is(n, -0) ? 0 : n;
}
export const formatHundredths = (n: number): string => (n / 100).toLocaleString("fr-FR", { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 });

/** IBAN : clé de contrôle vérifiée (modulo 97). Rend la forme sans espace, ou null. */
export function parseIban(v: string): string | null {
  const s = v.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(s) || (s.startsWith("FR") && s.length !== 27)) return null;
  let rest = 0;
  for (const ch of s.slice(4) + s.slice(0, 4)) for (const d of /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55)) rest = (rest * 10 + Number(d)) % 97;
  return rest === 1 ? s : null;
}
