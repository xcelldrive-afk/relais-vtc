/** Prix d'une course confirmée par XCELL : la grille de la zone de départ, saisie par XCELL dans l'administration. */
import { quote, type OptionKind, type Quote, type Tariff } from "@relais/shared";

export type ZoneTariff = Tariff & { /** Supplément pour un van, en pourcentage. */ vanPct: number; options: Partial<Record<OptionKind, number>> };
/** Options possibles sur ces courses : celles qu'un chauffeur peut préparer à l'avance. */
export const ORDER_OPTIONS = ["baby_seat", "child_seat", "booster", "welcome_sign", "pet"] as const satisfies readonly OptionKind[];

/** Une berline prend 4 passagers et 4 bagages. Au-delà, il faut un van. */
export const needsVan = (passengers: number, luggage: number): boolean => passengers > 4 || luggage > 4;

export function quoteZone(t: ZoneTariff, ride: { distanceM: number; durationS: number; pickupAt: Date; passengers: number; luggage: number; options?: Partial<Record<OptionKind, number>> }): Quote {
  const van = needsVan(ride.passengers, ride.luggage), up = (c: number) => (van ? Math.round((c * (100 + t.vanPct)) / 100) : c);
  return quote({
    distanceM: ride.distanceM, durationS: ride.durationS, pickupAt: ride.pickupAt, options: ride.options, optionPrices: t.options,
    tariff: { baseCents: up(t.baseCents), perKmCents: up(t.perKmCents), perMinCents: up(t.perMinCents), minimumCents: up(t.minimumCents), surcharge: t.surcharge },
  });
}

/** Règle du registre (migration 0001) : 15 % pour XCELL sur une course grand public. */
export const XCELL_BP = 1500;
export const xcellCut = (totalCents: number) => { const xcell = Math.round((totalCents * XCELL_BP) / 10_000); return { xcell, driver: totalCents - xcell }; };
