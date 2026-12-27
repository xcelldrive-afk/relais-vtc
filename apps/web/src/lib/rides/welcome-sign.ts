/** Pancarte d'accueil : le nom du passager en très grand, à montrer à la gare ou à l'aéroport. */
import { platformLabel, type RidePlatform } from "@relais/shared";

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

export function welcomeSign(input: {
  passengerName: string | null;
  clientName: string | null;
  company: string | null;
  platform?: RidePlatform;
}): { name: string; caption: string | null } | null {
  const name = clean(input.passengerName) || clean(input.clientName);
  if (!name) return null;
  const caption = input.platform ? platformLabel(input.platform) : clean(input.company) || null;
  return { name, caption };
}

/** Taille de police en vw : le nom tient sur l'écran, sans descendre sous 6 vw ni dépasser 22 vw. */
export function signFontVw(name: string): number {
  return Math.min(22, Math.max(6, Math.round(140 / Math.max(name.length, 1))));
}
