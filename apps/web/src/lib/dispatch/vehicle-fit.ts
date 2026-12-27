import "server-only";
import { withUser } from "@/lib/db";

export type ActiveVehicle = { category: string; seats: number; luggage: number | null };
type Need = { vehicleCategory: string; passengers: number; luggage: number };

export async function listActiveVehicles(driverId: string): Promise<ActiveVehicle[]> {
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT category, seats, luggage_capacity FROM app.vehicles WHERE driver_id = ${driverId} AND is_active`,
  ]);
  return (rows as { category: string; seats: number | string; luggage_capacity: number | string | null }[]).map((v) => ({
    category: v.category, seats: Number(v.seats), luggage: v.luggage_capacity === null ? null : Number(v.luggage_capacity),
  }));
}

const DEMANDED: Record<string, string> = { van: "un van", premium: "une voiture premium", electrique: "une voiture électrique" };

/**
 * Ce que le chauffeur doit vérifier avant d'accepter, ou null si un même véhicule convient.
 * Le nombre de places est aussi contrôlé par la base (0085) ; la catégorie et les bagages restent à son appréciation.
 */
export function vehicleWarning(need: Need, vehicles: readonly ActiveVehicle[]): string | null {
  if (!vehicles.length) return "Aucun véhicule actif dans ton espace : vérifie que le tien convient.";
  const big = vehicles.filter((v) => v.seats >= need.passengers);
  if (!big.length) return `Il faut ${need.passengers} places passagers : aucun de tes véhicules n'en a assez.`;
  const wanted = DEMANDED[need.vehicleCategory];
  const right = wanted ? big.filter((v) => v.category === need.vehicleCategory) : big;
  if (!right.length) return `Cette course demande ${wanted} : vois avec ton collègue avant de venir avec un autre véhicule.`;
  if (right.every((v) => v.luggage !== null && v.luggage < need.luggage)) return `Il y a ${need.luggage} bagages : c'est plus que la capacité indiquée pour ton véhicule.`;
  return null;
}
