/**
 * Confirmation immédiate (migration 0117). La base décide si le chauffeur est libre ; ici, on vérifie que le départ est près de chez lui
 * et que le trajet a vraiment été calculé. Au moindre doute, la demande attend la réponse du chauffeur : jamais de fausse confirmation.
 */
import { cityBySlug, DESTINATIONS, TRANSPORT_HUBS } from "@relais/shared";
import { sqlOwner } from "@/lib/db";
import { citySlug, departmentsOf, getDirectory } from "@/lib/directory";
import type { RouteSource } from "@/lib/route";

/** Délais proposés au chauffeur, en heures. Contrôlés aussi par la base. */
export const INSTANT_LEADS = [1, 2, 3, 6, 12, 24, 48] as const;
export const DEFAULT_INSTANT_LEAD = 3;
const NEAR_KM = 40;

type Pickup = { label: string; lon: number; lat: number };

/** Département du code postal écrit dans l'adresse. */
export function departmentOfLabel(label: string): string | null {
  const zip = /(?:^|\D)(\d{5})(?!\d)/.exec(label)?.[1];
  if (!zip) return null;
  return zip.startsWith("20") ? (zip < "20200" ? "2A" : "2B") : zip.slice(0, 2);
}

const km = (a: Pickup | { lon: number; lat: number }, b: { lon: number; lat: number }) =>
  111.2 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180));

export function isNear(pickup: Pickup, departments: ReadonlySet<string>): boolean {
  const code = departmentOfLabel(pickup.label);
  if (code && departments.has(code)) return true;
  // Gare, aéroport ou commune voisine d'un autre département : à moins de 40 km d'un lieu connu du chauffeur.
  return [...TRANSPORT_HUBS, ...DESTINATIONS].some((h) => departments.has(cityBySlug(h.citySlug)?.department ?? "") && km(pickup, h) <= NEAR_KM);
}

type Who = { slug: string; city: string | null };
type Ride = { pickup: Pickup; dropoff: { lon: number; lat: number }; pickupAt: Date; passengers: number; luggage: number };

/** Départ dans la zone du chauffeur : son département et ses villes de l'annuaire, sinon sa ville. */
export async function nearDrivers(drivers: readonly Who[], pickup: Pickup): Promise<Set<string>> {
  const directory = await getDirectory();
  return new Set(drivers.filter((d) => {
    const listed = directory.find((e) => e.slug === d.slug);
    const home = d.city ? cityBySlug(citySlug(d.city))?.department : undefined;
    return isNear(pickup, listed ? departmentsOf(listed) : new Set(home ? [home] : []));
  }).map((d) => d.slug));
}

/** Chauffeurs qui seront confirmés aussitôt pour ce trajet. Une panne, ou une base sans 0117, ne promet rien. */
export async function instantDrivers(drivers: readonly Who[], ride: Ride, route: { durationS: number; source: RouteSource }): Promise<Set<string>> {
  if (route.source === "estimation" || drivers.length === 0) return new Set();
  try {
    const near = [...(await nearDrivers(drivers, ride.pickup))];
    if (near.length === 0) return new Set();
    const rows = (await sqlOwner()`SELECT slug FROM app.public_instant(${near}::text[], ${ride.pickupAt.toISOString()}::timestamptz, ${Math.round(route.durationS)}::int,
      ${ride.pickup.lon}::float8, ${ride.pickup.lat}::float8, ${ride.dropoff.lon}::float8, ${ride.dropoff.lat}::float8, ${ride.passengers}::int, ${ride.luggage}::int)`) as { slug: string }[] | undefined;
    return new Set((rows ?? []).map((r) => r.slug).filter((s) => near.includes(s)));
  } catch {
    return new Set();
  }
}

/** Transmis à la base avec la demande : elle relit l'agenda sous verrou avant de confirmer. */
export async function instantAllowed(driver: Who, pickup: Pickup, source: RouteSource): Promise<boolean> {
  if (source === "estimation") return false;
  try { return (await nearDrivers([driver], pickup)).has(driver.slug); } catch { return false; }
}
