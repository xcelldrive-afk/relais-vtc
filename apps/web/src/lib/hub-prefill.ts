/** Aéroport ou gare déjà rempli sur la page d'un chauffeur (?vers=<lieu> : arrivée ; ?depuis=<lieu> : départ). */
import { hubBySlug, hubPlace } from "@relais/shared";
import type { Place } from "@/components/address-field";

type Search = { vers?: string | string[]; depuis?: string | string[] };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function hubPrefill(sp: Search): { from: Place | null; to: Place | null; hub: string | null; direction: "vers" | "depuis" | null } {
  const to = hubBySlug(first(sp.vers));
  if (to) return { from: null, to: hubPlace(to), hub: to.name, direction: "vers" };
  const from = hubBySlug(first(sp.depuis));
  if (from) return { from: hubPlace(from), to: null, hub: from.name, direction: "depuis" };
  return { from: null, to: null, hub: null, direction: null };
}
