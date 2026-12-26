import "server-only";
import { hubsOfCity, quote, type Hub } from "@relais/shared";
import { unstable_cache } from "next/cache";
import type { DirectoryEntry } from "@/lib/directory";
import { getPublicDriver } from "@/lib/public-booking";
import { computeRoute, type Route } from "@/lib/route";

export type LocalPrice = { slug: string; company: string; cents: number };
export type LocalPrices = { from: Hub; to: Hub; distanceM: number; durationS: number; prices: LocalPrice[] };

// Un itinéraire entre deux lieux fixes ne bouge pas : relu une fois par semaine, jamais à chaque visite.
const routeBetween = unstable_cache((from: Hub, to: Hub): Promise<Route> => computeRoute(from, to), ["trajet-entre-lieux"], { revalidate: 7 * 24 * 3600 });

/**
 * Prix réel gare ↔ aéroport avec la grille de chaque chauffeur, sans option. Même calcul que sa page de réservation.
 * Rien si l'itinéraire n'est qu'une estimation à vol d'oiseau : on n'affiche jamais un prix approximatif.
 */
export async function getLocalPrices(citySlug: string, drivers: DirectoryEntry[]): Promise<LocalPrices | null> {
  const hubs = hubsOfCity(citySlug);
  const from = hubs.find((h) => h.kind === "gare"), to = hubs.find((h) => h.kind === "aeroport");
  if (!from || !to || drivers.length === 0) return null;
  const route = await routeBetween(from, to);
  if (route.source === "estimation") return null;
  const list = await Promise.all(drivers.slice(0, 20).map((d) => getPublicDriver(d.slug).catch(() => null)));
  const prices = list.flatMap((d) => (d ? [{ slug: d.slug, company: d.company, cents: quote({ distanceM: route.distanceM, durationS: route.durationS, tariff: d.tariff }).totalCents }] : []));
  prices.sort((a, b) => a.cents - b.cents);
  return prices.length ? { from, to, distanceM: route.distanceM, durationS: route.durationS, prices } : null;
}
