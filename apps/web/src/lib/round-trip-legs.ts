/** Les deux trajets d'un aller-retour : règles communes au client et au chauffeur. */
import type { QuoteLine } from "@relais/shared";

/** Le retour du même trajet : adresses inversées, mêmes passagers, mêmes options. */
export const returnLeg = <T extends { pickup: unknown; dropoff: unknown; pickupAt: unknown; returnAt?: string }>(r: T): Omit<T, "returnAt"> => {
  const { returnAt, ...leg } = r;
  return { ...leg, pickup: r.dropoff, dropoff: r.pickup, pickupAt: returnAt! };
};
/** Un seul prix à montrer pour les deux trajets ; le détail dit lequel. « Immédiat » seulement si les deux le sont. */
export function bothLegs<T extends { totalCents: number; lines: QuoteLine[] }>(out: T, back: T): Pick<T, "totalCents" | "lines"> {
  const name = (leg: string, l: QuoteLine): QuoteLine => ({ ...l, label: `${leg} : ${l.label.charAt(0).toLowerCase()}${l.label.slice(1)}` });
  return { totalCents: out.totalCents + back.totalCents, lines: [...out.lines.map((l) => name("Aller", l)), ...back.lines.map((l) => name("Retour", l))] };
}
