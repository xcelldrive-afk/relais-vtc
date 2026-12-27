/**
 * Majoration de nuit, du dimanche et des jours fériés, fixée par le chauffeur dans sa grille (en pourcentage du prix de la course).
 * L'heure qui compte est celle de la prise en charge, en heure de Paris. Le dimanche ou un jour férié, seule sa majoration compte, même la nuit
 * et même si celle de nuit est plus élevée (décision de Mehdi, 27/12/2026). Sans majoration du dimanche, celle de nuit s'applique tous les jours.
 */
import { toParisLocal } from "./paris-time";

export type SurchargeRule = { nightPct: number; nightFrom: number; nightTo: number; sundayPct: number };
export const NO_SURCHARGE: SurchargeRule = { nightPct: 0, nightFrom: 20, nightTo: 7, sundayPct: 0 };

/** Dimanche de Pâques (calendrier grégorien), en jours depuis le 1er janvier 1970. */
function easter(year: number): number {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1) / 86_400_000;
}

const FIXED = new Set(["01-01", "05-01", "05-08", "07-14", "08-15", "11-01", "11-11", "12-25"]);
/** Les 11 jours fériés nationaux. `day` : "YYYY-MM-DD". */
export function isPublicHoliday(day: string): boolean {
  if (FIXED.has(day.slice(5))) return true;
  const n = Date.parse(`${day}T00:00:00Z`) / 86_400_000 - easter(Number(day.slice(0, 4)));
  return n === 1 || n === 39 || n === 50;
}

export function surchargeAt(rule: SurchargeRule | undefined, pickupAt: Date): { pct: number; label: string } | null {
  if (!rule) return null;
  const local = toParisLocal(pickupAt), day = local.slice(0, 10), hour = Number(local.slice(11, 13));
  const night = rule.nightFrom < rule.nightTo ? hour >= rule.nightFrom && hour < rule.nightTo : hour >= rule.nightFrom || hour < rule.nightTo;
  const holiday = isPublicHoliday(day), sunday = new Date(`${day}T00:00:00Z`).getUTCDay() === 0;
  const nightPct = night ? rule.nightPct : 0, sundayPct = holiday || sunday ? rule.sundayPct : 0;
  if (sundayPct > 0) return { pct: sundayPct, label: `Majoration ${holiday ? "jour férié" : "dimanche"} (+${sundayPct} %)` };
  return nightPct > 0 ? { pct: nightPct, label: `Majoration de nuit (+${nightPct} %)` } : null;
}

export const hasSurcharge = (rule: SurchargeRule | undefined) => Boolean(rule && (rule.nightPct > 0 || rule.sundayPct > 0));

/** « +20 % de 20 h à 7 h, +10 % les dimanches et jours fériés, de jour comme de nuit » ; vide sans majoration. */
export function surchargeSummary(rule: SurchargeRule | undefined): string {
  if (!rule) return "";
  return [rule.nightPct > 0 && `+${rule.nightPct} % de ${rule.nightFrom} h à ${rule.nightTo} h`, rule.sundayPct > 0 && `+${rule.sundayPct} % les dimanches et jours fériés${rule.nightPct > 0 ? ", de jour comme de nuit" : ""}`].filter(Boolean).join(", ");
}
