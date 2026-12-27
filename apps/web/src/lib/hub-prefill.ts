/** Trajet déjà rempli sur la page d'un chauffeur ou du comparateur (?vers=<lieu> : arrivée ; ?depuis=<lieu> : départ ; les deux ensemble aussi). */
import { bookingPlace } from "@relais/shared";
import type { Place } from "@/components/address-field";

type Search = { vers?: string | string[]; depuis?: string | string[] };
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function hubPrefill(sp: Search): { from: Place | null; to: Place | null; hub: string | null; direction: "vers" | "depuis" | null } {
  const to = bookingPlace(first(sp.vers)), from = first(sp.vers) === first(sp.depuis) ? null : bookingPlace(first(sp.depuis));
  if (to) return { from, to, hub: to.label, direction: "vers" };
  if (from) return { from, to: null, hub: from.label, direction: "depuis" };
  return { from: null, to: null, hub: null, direction: null };
}
