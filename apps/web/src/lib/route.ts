import "server-only";
import { inMetropolitanFrance } from "@relais/shared";
import {isDriverPilot} from "./pilot-config";
import {fetchIgnRoute} from "./ign-route";
/**
 * Distance et durée d'un trajet en voiture.
 * - Avec GOOGLE_ROUTES_API_KEY (ou GOOGLE_MAPS_API_KEY existante) : Google Routes.
 * - Pilote : IGN BD TOPO OSRM, sans trafic en temps réel, si Google indisponible.
 * - Dernier repli : estimation à vol d’oiseau, signalée comme telle.
 */
export type Point = { lon: number; lat: number };
export type RouteSource = "google" | "ign" | "estimation";
export type Route = { distanceM: number; durationS: number; source: RouteSource };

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

class RoutesError extends Error {
  constructor(public readonly reason: string) {
    super("Google Routes indisponible");
  }
}

async function googleRoute(o: Point, d: Point, key: string, fetchFn: typeof fetch, departureAt?: Date): Promise<Route> {
  const planned = departureAt && departureAt.getTime() > Date.now() ? departureAt.toISOString() : undefined;
  const res = await fetchFn("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    signal: AbortSignal.timeout(4500),
    cache: "no-store",
    headers: { "content-type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "routes.duration,routes.distanceMeters" },
    body: JSON.stringify({
      origin: { location: { latLng: { longitude: o.lon, latitude: o.lat } } },
      destination: { location: { latLng: { longitude: d.lon, latitude: d.lat } } },
      travelMode: "DRIVE",
      routingPreference: "TRAFFIC_AWARE",
      ...(planned ? { departureTime: planned } : {}),
    }),
  });
  if (!res.ok) throw new RoutesError(`http_${res.status}`);
  const data = (await res.json()) as { routes?: { distanceMeters?: unknown; duration?: unknown }[] } | null;
  const r = data?.routes?.[0];
  const distanceM = r?.distanceMeters;
  const seconds = typeof r?.duration === "string" && /^\d+(?:\.\d{1,9})?s$/.test(r.duration) ? Number(r.duration.slice(0, -1)) : NaN;
  if (typeof distanceM !== "number" || !Number.isSafeInteger(distanceM) || distanceM < 0 || !Number.isSafeInteger(Math.ceil(seconds))) {
    throw new RoutesError("invalid_response");
  }
  return { distanceM, durationS: Math.ceil(seconds), source: "google" };
}

export async function computeRoute(from: Point, to: Point, fetchFn: typeof fetch = fetch, departureAt?: Date): Promise<Route> {
  const key = process.env.GOOGLE_ROUTES_API_KEY?.trim() || process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (key) {
    try {
      return await googleRoute(from, to, key, fetchFn, departureAt);
    } catch (error) {
      console.error("[routes] estimation utilisée", error instanceof RoutesError ? error.reason : "provider_unavailable");
    }
  }
  if(isDriverPilot(process.env)&&process.env.VERCEL_ENV==="preview"&&process.env.RELAIS_PILOT_IGN_ROUTES==="1"&&inFrance(from)&&inFrance(to)){
    try{return await fetchIgnRoute(from,to,fetchFn);}catch{console.error("[routes] IGN indisponible, estimation utilisée");}
  }
  const distanceM = Math.round(haversineM(from, to) * 1.3);
  const durationS = Math.round((distanceM / 1000 / 45) * 3600 + 180);
  return { distanceM, durationS, source: "estimation" };
}
