/** Répartir un groupe entre plusieurs véhicules. Sans serveur : le formulaire et l'enregistrement font le même calcul. */
import { MAX_GROUP, type QuoteLine } from "@relais/shared";

export const MAX_VEHICLES = 10;
export const seatsOf = (vehicle: string) => (vehicle === "van" ? 8 : 4);
/** Assez de véhicules pour tout le monde, et au moins deux : sinon ce n'est pas un groupe. */
export const minVehicles = (people: number, vehicle: string) => Math.max(2, Math.ceil(people / seatsOf(vehicle)));

/** Au plus juste : 30 personnes dans 4 véhicules → 8, 8, 7, 7. */
export const spread = (total: number, n: number): number[] => Array.from({ length: n }, (_, i) => Math.floor(total / n) + (i < total % n ? 1 : 0));

export type GroupInput = { people: number; luggage: number; vehicles: number };
export type GroupError = "people" | "luggage" | "vehicles";
export function groupError({ people, luggage, vehicles }: GroupInput, vehicle: string): GroupError | null {
  if (!Number.isInteger(people) || people < 2 || people > MAX_GROUP) return "people";
  if (!Number.isInteger(vehicles) || vehicles < minVehicles(people, vehicle) || vehicles > MAX_VEHICLES || vehicles > people) return "vehicles";
  if (!Number.isInteger(luggage) || luggage < 0 || luggage > vehicles * 12) return "luggage";
  return null;
}

/** Les options vont dans le premier véhicule ; les autres ont le prix du trajet seul. */
export function groupPrice(first: { totalCents: number; lines: QuoteLine[] }, plainCents: number, vehicles: number): { totalCents: number; lines: QuoteLine[] } {
  const others = vehicles - 1, totalCents = first.totalCents + plainCents * others;
  if (first.totalCents === plainCents) return { totalCents, lines: [{ label: `${vehicles} véhicules, même prix chacun`, cents: totalCents }] };
  return { totalCents, lines: [...first.lines.map((l) => ({ ...l, label: `Véhicule 1 : ${l.label.charAt(0).toLowerCase()}${l.label.slice(1)}` })), { label: others === 1 ? "Véhicule 2" : `Véhicules 2 à ${vehicles}`, cents: plainCents * others }] };
}
