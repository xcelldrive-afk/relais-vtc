import "server-only";
import { destinationsOf, hubsOfCity, quote, type Hub } from "@relais/shared";
import { unstable_cache } from "next/cache";
import type { DirectoryEntry } from "@/lib/directory";
import { getPublicDriver, type PublicDriver } from "@/lib/public-booking";
import { computeRoute, type Point, type Route } from "@/lib/route";

export type LocalPrice = { slug: string; company: string; cents: number };
export type LocalPrices = { from: Hub; to: Hub; distanceM: number; durationS: number; prices: LocalPrice[] };

// Un itinéraire entre deux lieux fixes ne bouge pas : relu une fois par semaine, jamais à chaque visite.
const routeBetween = unstable_cache((from: Point, to: Point): Promise<Route> => computeRoute(from, to), ["trajet-entre-lieux"], { revalidate: 7 * 24 * 3600 });

const grids = async (drivers: DirectoryEntry[]): Promise<PublicDriver[]> =>
  (await Promise.all(drivers.slice(0, 20).map((d) => getPublicDriver(d.slug).catch(() => null)))).filter((d): d is PublicDriver => d !== null);
const cents = (d: PublicDriver, r: Route) => quote({ distanceM: r.distanceM, durationS: r.durationS, tariff: d.tariff }).totalCents;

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
  const list = await grids(drivers);
  const prices = list.map((d) => ({ slug: d.slug, company: d.company, cents: cents(d, route) }));
  prices.sort((a, b) => a.cents - b.cents);
  return prices.length ? { from, to, distanceM: route.distanceM, durationS: route.durationS, prices } : null;
}

export type DestinationPrice = { slug: string; name: string; distanceM: number; durationS: number; minCents: number; maxCents: number };
export type DestinationPrices = { from: Hub; rows: DestinationPrice[] };

/** Du moins cher au plus cher des chauffeurs de la ville, vers chaque destination courante. Un trajet seulement estimé n'est pas montré. */
export async function getDestinationPrices(citySlug: string, drivers: DirectoryEntry[]): Promise<DestinationPrices | null> {
  const from = hubsOfCity(citySlug).find((h) => h.kind === "gare"), destinations = destinationsOf(citySlug);
  if (!from || destinations.length === 0 || drivers.length === 0) return null;
  const [list, routes] = await Promise.all([grids(drivers), Promise.all(destinations.map((d) => routeBetween({ lat: from.lat, lon: from.lon }, { lat: d.lat, lon: d.lon }).catch(() => null)))]);
  if (list.length === 0) return null;
  const rows = destinations.flatMap((d, i) => {
    const r = routes[i];
    if (!r || r.source === "estimation") return [];
    const all = list.map((x) => cents(x, r));
    return [{ slug: d.slug, name: d.name, distanceM: r.distanceM, durationS: r.durationS, minCents: Math.min(...all), maxCents: Math.max(...all) }];
  }).sort((a, b) => a.distanceM - b.distanceM);
  return rows.length ? { from, rows } : null;
}
