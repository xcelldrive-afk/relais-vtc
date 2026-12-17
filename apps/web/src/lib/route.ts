import { inMetropolitanFrance } from "@relais/shared";
/**
 * Distance et durée d'un trajet en voiture.
 * - Avec GOOGLE_MAPS_API_KEY : Google Routes (trafic compris).
 * - Sans clé ou en cas d'erreur : estimation (vol d'oiseau × 1,3, 45 km/h de moyenne + 3 min), signalée comme telle.
 */
export type Point = { lon: number; lat: number };
export type Route = { distanceM: number; durationS: number; source: "google" | "estimation" };

/** France métropolitaine et Corse (contour simplifié, voir @relais/shared/france). */
export const inFrance = (p: Point) => inMetropolitanFrance(p);

function haversineM(a: Point, b: Point) {
  const r = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

async function googleRoute(o: Point, d: Point, key: string, fetchFn: typeof fetch): Promise<Route> {
  const res = await fetchFn("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: { "content-type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "routes.duration,routes.distanceMeters" },
    body: JSON.stringify({
      origin: { location: { latLng: { longitude: o.lon, latitude: o.lat } } },
      destination: { location: { latLng: { longitude: d.lon, latitude: d.lat } } },
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_AWARE",
    }),
  });
  if (!res.ok) throw new Error(`Google Routes : HTTP ${res.status}`);
  const data = (await res.json()) as { routes?: { distanceMeters?: number; duration?: string }[] };
  const r = data.routes?.[0];
  if (!r?.distanceMeters || !r.duration) throw new Error("Google Routes : aucun itinéraire");
  return { distanceM: r.distanceMeters, durationS: parseInt(r.duration, 10), source: "google" };
}

export async function computeRoute(from: Point, to: Point, fetchFn: typeof fetch = fetch): Promise<Route> {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (key) {
    try {
      return await googleRoute(from, to, key, fetchFn);
    } catch (error) {
      console.error("Calcul d'itinéraire Google indisponible, estimation utilisée", error);
    }
  }
  const distanceM = Math.round(haversineM(from, to) * 1.3);
  const durationS = Math.round((distanceM / 1000 / 45) * 3600 + 180);
  return { distanceM, durationS, source: "estimation" };
}
