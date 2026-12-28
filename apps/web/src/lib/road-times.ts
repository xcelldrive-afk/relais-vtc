import "server-only";
import { bookingPlace } from "@relais/shared";
import { unstable_cache } from "next/cache";
import { fetchIgnRoute } from "./ign-route";

export type RoadTime = { from: string; to: string; fromSlug: string; toSlug: string; distanceM: number; durationS: number };

// Service public et gratuit de l'IGN, sans clé. Une route entre deux lieux fixes ne bouge pas : relue une fois par mois.
const cached = unstable_cache((fLon: number, fLat: number, tLon: number, tLat: number) => fetchIgnRoute({ lon: fLon, lat: fLat }, { lon: tLon, lat: tLat }), ["duree-ign"], { revalidate: 30 * 24 * 3600 });
/** Après une panne, on n'attend pas de nouveau à chaque visite. */
let quietUntil = 0;

/** Durées de voiture hors circulation. Rien si l'IGN ne répond pas : jamais une durée devinée. */
export async function roadTimes(pairs: readonly (readonly [string, string])[]): Promise<RoadTime[]> {
  const rows = await Promise.all(pairs.map(async ([a, b]) => {
    const from = bookingPlace(a), to = bookingPlace(b);
    if (!from || !to || Date.now() < quietUntil) return null;
    try {
      const r = await cached(from.lon, from.lat, to.lon, to.lat);
      return { from: from.label, to: to.label, fromSlug: a, toSlug: b, distanceM: r.distanceM, durationS: r.durationS };
    } catch {
      quietUntil = Date.now() + 5 * 60_000;
      return null;
    }
  }));
  return rows.filter((r) => r !== null);
}
