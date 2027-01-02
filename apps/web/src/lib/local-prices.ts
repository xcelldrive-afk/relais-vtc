import "server-only";
import { destinationsOf, formatEuros, hasSurcharge, hubsOfCity, quote, type Hub } from "@relais/shared";
import { unstable_cache } from "next/cache";
import type { DirectoryEntry } from "@/lib/directory";
import { getPublicDriver, type PublicDriver } from "@/lib/public-booking";
import { computeRoute, type Point, type Route } from "@/lib/route";

export type LocalPrice = { slug: string; company: string; cents: number };
export type LocalPrices = { from: Hub; to: Hub; distanceM: number; durationS: number; prices: LocalPrice[]; /** Un chauffeur au moins majore la nuit ou le dimanche : le prix affiché est celui de jour. */ surcharged: boolean };

// Un itinéraire entre deux lieux fixes ne bouge pas : relu une fois par semaine, jamais à chaque visite.
// Une estimation (fournisseur en panne) est une erreur, donc jamais gardée en mémoire : la visite suivante réessaie.
const cachedRoute = unstable_cache(async (from: Point, to: Point): Promise<Route> => {
  const r = await computeRoute(from, to);
  if (r.source === "estimation") throw new Error("Itinéraire indisponible");
  return r;
}, ["trajet-entre-lieux-reel"], { revalidate: 7 * 24 * 3600 });
const routeBetween = (from: Point, to: Point) => cachedRoute({ lat: from.lat, lon: from.lon }, { lat: to.lat, lon: to.lon }).catch(() => null);

const BATCH = 20, MAX_SHOWN = 20;
/** Toutes les grilles, par paquets. `null` à la place d'un chauffeur illisible. */
async function grids(drivers: DirectoryEntry[]): Promise<(PublicDriver | null)[]> {
  const out: (PublicDriver | null)[] = [];
  for (let i = 0; i < drivers.length; i += BATCH) out.push(...(await Promise.all(drivers.slice(i, i + BATCH).map((d) => getPublicDriver(d.slug).catch(() => null)))));
  return out;
}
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
  if (!route) return null;
  const list = await grids(drivers);
  const surcharged = list.some((d) => hasSurcharge(d?.tariff.surcharge));
  const prices = list.filter((d) => d !== null).map((d) => ({ slug: d.slug, company: d.company, cents: cents(d, route) }));
  prices.sort((a, b) => a.cents - b.cents);
  // Les moins chers de toute la ville, pas les premiers de la liste.
  return prices.length ? { from, to, distanceM: route.distanceM, durationS: route.durationS, prices: prices.slice(0, MAX_SHOWN), surcharged } : null;
}

/** La réponse en une phrase, lisible seule : le moins cher des chauffeurs de la ville, de jour. */
export const priceAnswer = (p: LocalPrices): string =>
  `De la ${p.from.name.replace(/^Gare/, "gare")} à l'${p.to.name.replace(/^Aéroport/, "aéroport")}, un VTC coûte à partir de ${formatEuros(p.prices[0]!.cents)} pour toute la voiture, en journée.`;

/** Même prix, en plus court, pour l'ouverture de la page. */
export const priceShort = (p: LocalPrices): string => `De la gare à l'aéroport, à partir de ${formatEuros(p.prices[0]!.cents)} pour toute la voiture, en journée.`;

export type DestinationPrice = { slug: string; name: string; distanceM: number; durationS: number; minCents: number; maxCents: number };
export type DestinationPrices = { from: Hub; rows: DestinationPrice[]; surcharged: boolean };

/**
 * Du moins cher au plus cher de tous les chauffeurs de la ville, vers chaque destination courante. Un trajet seulement estimé n'est pas montré.
 * Si une seule grille est illisible, la fourchette pourrait être fausse : pas de tableau cette fois-ci.
 */
export async function getDestinationPrices(citySlug: string, drivers: DirectoryEntry[]): Promise<DestinationPrices | null> {
  const from = hubsOfCity(citySlug).find((h) => h.kind === "gare"), destinations = destinationsOf(citySlug);
  if (!from || destinations.length === 0 || drivers.length === 0) return null;
  const [list, routes] = await Promise.all([grids(drivers), Promise.all(destinations.map((d) => routeBetween(from, d)))]);
  if (!list.every((d) => d !== null)) return null;
  const rows = destinations.flatMap((d, i) => {
    const r = routes[i];
    if (!r) return [];
    const all = list.map((x) => cents(x, r));
    return [{ slug: d.slug, name: d.name, distanceM: r.distanceM, durationS: r.durationS, minCents: Math.min(...all), maxCents: Math.max(...all) }];
  }).sort((a, b) => a.distanceM - b.distanceM);
  return rows.length ? { from, rows, surcharged: list.some((d) => hasSurcharge(d.tariff.surcharge)) } : null;
}

export type TripPrice = { distanceM: number; durationS: number; minCents: number; maxCents: number; drivers: number; surcharged: boolean };
/** Prix réel d'un trajet précis, avec la grille des chauffeurs de la ville de départ. Rien sans chauffeur, ni sur une distance estimée. */
export async function getTripPrice(from: Point, to: Point, drivers: DirectoryEntry[]): Promise<TripPrice | null> {
  if (drivers.length === 0) return null;
  const route = await routeBetween(from, to);
  if (!route) return null;
  const list = (await grids(drivers)).filter((d) => d !== null), all = list.map((d) => cents(d, route));
  return all.length ? { distanceM: route.distanceM, durationS: route.durationS, minCents: Math.min(...all), maxCents: Math.max(...all), drivers: all.length, surcharged: list.some((d) => hasSurcharge(d.tariff.surcharge)) } : null;
}
