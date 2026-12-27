/**
 * Prix d'une course selon la grille du chauffeur, calculé côté serveur.
 */
import { quote, type OptionKind, type Quote } from "@relais/shared";
import { getDriverPricing } from "@/lib/drivers/tariffs";
import { computeRoute, type Point, type Route } from "@/lib/route";

export class NoTariffError extends Error {
  constructor() {
    super("Grille de prix à renseigner");
    this.name = "NoTariffError";
  }
}

export async function priceRide(
  driverId: string,
  ride: { from: Point; to: Point; /** Pour la majoration de nuit, du dimanche et des jours fériés. */ pickupAt: Date | null; options: Partial<Record<OptionKind, number>> },
): Promise<{ route: Route; quote: Quote }> {
  const { tariff, options } = await getDriverPricing(driverId);
  if (!tariff) throw new NoTariffError();
  const route = await computeRoute(ride.from, ride.to);
  return {
    route,
    quote: quote({ distanceM: route.distanceM, durationS: route.durationS, tariff, pickupAt: ride.pickupAt ?? undefined, options: ride.options, optionPrices: options }),
  };
}
