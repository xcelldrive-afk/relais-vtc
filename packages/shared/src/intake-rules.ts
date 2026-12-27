/**
 * Règles pures utilisées pour remplir une course à partir d'une demande collée.
 */
import type { OptionKind } from "./pricing";

/** Mêmes valeurs que le type app.vehicle_cat de la base. */
export type VehicleCategory = "berline" | "van" | "premium" | "electrique";

/**
 * Sièges possibles selon l'âge de l'enfant. Plusieurs valeurs : le chauffeur tranche.
 * Repères : siège bébé jusqu'à 13 kg, siège enfant de 9 à 18 kg, rehausseur de 15 à 36 kg.
 */
export function childSeatCandidates(ageYears: number): OptionKind[] {
  if (ageYears < 1) return ["baby_seat"];
  if (ageYears <= 3) return ["child_seat"];
  if (ageYears === 4) return ["child_seat", "booster"];
  if (ageYears <= 10) return ["booster"];
  return [];
}

/** Van conseillé au-delà de 4 passagers ou de 3 valises. */
export function suggestVehicle(passengers: number | null, luggage: number | null): VehicleCategory {
  return (passengers ?? 0) > 4 || (luggage ?? 0) > 3 ? "van" : "berline";
}

/** Numéro au format international E.164 (France par défaut), ou null s'il est illisible. */
export function normalizePhone(raw: string): string | null {
  let s = raw.replace(/[\s.\-()]/g, "");
  if (s.startsWith("00")) s = "+" + s.slice(2);
  else if (/^0\d{9}$/.test(s)) s = "+33" + s.slice(1);
  return /^\+\d{8,15}$/.test(s) ? s : null;
}
