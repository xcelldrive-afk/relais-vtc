import "server-only";
import { distanceMeters, validPoint, type Point } from "@/lib/address-search";
import { sqlOwner, withUser } from "@/lib/db";
import { computeRoute } from "@/lib/route";
import type { LiveRoute, LiveTrip } from "@/lib/live-ride-types";

/**
 * Suivi en direct (migration 0080). La position n'existe que pendant la course, une seule par course,
 * et n'est montrée qu'au porteur du lien de suivi. Sans migration, tout revient au suivi par étapes.
 */
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const LIVE_STATUSES = new Set(["en_route", "arrived", "on_board"]);

export async function beginRidePosition(driverId: string, bookingId: string): Promise<string | null> {
  if (!UUID.test(bookingId)) return null;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT app.ride_position_begin(${bookingId}) AS session_id`]);
  const sessionId=(rows as {session_id:string|null}[])[0]?.session_id;
  return sessionId && UUID.test(sessionId) ? sessionId : null;
}

export async function setRidePosition(driverId: string, bookingId: string, sessionId: string, p: unknown): Promise<boolean> {
  if (!UUID.test(bookingId) || !UUID.test(sessionId) || !validPoint(p)) return false;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT app.ride_position_set_authorized(${bookingId}, ${sessionId}, ${p.lat}, ${p.lon}) AS ok`]);
  return (rows as { ok: boolean }[])[0]?.ok === true;
}

export async function stopAuthorizedRidePosition(driverId: string, bookingId: string, sessionId: string): Promise<boolean> {
  if (!UUID.test(bookingId) || !UUID.test(sessionId)) return false;
  const [rows]=await withUser(driverId,(sql)=>[sql`SELECT app.ride_position_stop_authorized(${bookingId},${sessionId}) AS ok`]);
  return (rows as {ok:boolean}[])[0]?.ok===true;
}

export async function stopRidePosition(driverId: string, bookingId: string): Promise<void> {
  if (UUID.test(bookingId)) await withUser(driverId, (sql) => [sql`SELECT app.ride_position_stop(${bookingId})`]);
}

const MAX_POINTS = 120;
export function thin<T>(points: T[], max = MAX_POINTS): T[] {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => points[Math.round(i * step)]!);
}

/** Itinéraire public IGN (gratuit, sans clé, sans trafic). En panne : estimation maison, sans tracé inventé. */
export async function liveRoute(from: Point, to: Point, fetchFn: typeof fetch = fetch): Promise<LiveRoute> {
  try {
    const url = new URL("https://data.geopf.fr/navigation/itineraire");
    for (const [k, v] of Object.entries({
      resource: "bdtopo-osrm", profile: "car", optimization: "fastest", getSteps: "false", geometryFormat: "geojson",
      start: `${from.lon},${from.lat}`, end: `${to.lon},${to.lat}`,
    })) url.searchParams.set(k, v);
    const res = await fetchFn(url, { signal: AbortSignal.timeout(3500), cache: "no-store" });
    if (!res.ok) throw new Error("http");
    const d = (await res.json()) as { duration?: unknown; distance?: unknown; geometry?: { coordinates?: unknown } };
    const line = Array.isArray(d.geometry?.coordinates) ? (d.geometry.coordinates as [number, number][]).map(([lon, lat]) => ({ lat, lon })).filter(validPoint) : [];
    if (typeof d.duration !== "number" || !Number.isFinite(d.duration) || d.duration < 0 || line.length < 2) throw new Error("format");
    return { durationS: Math.round(d.duration), source: "ign", line: thin(line) };
  } catch {
    const r = await computeRoute(from, to, fetchFn);
    return { durationS: r.durationS, source: r.source, line: [] };
  }
}

const cache = new Map<string, { until: number; route: Promise<LiveRoute> }>();
const near = (p: Point) => `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`;
/** Un calcul par zone d'environ 100 m et par minute : pas une requête à chaque rafraîchissement du client. */
function cachedRoute(from: Point, to: Point, now = Date.now()): Promise<LiveRoute> {
  const key = `${near(from)}>${near(to)}`;
  const hit = cache.get(key);
  if (hit && hit.until > now) return hit.route;
  const route = liveRoute(from, to);
  cache.delete(key);
  cache.set(key, { until: now + 60_000, route });
  while (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return route;
}

type Row = {
  status: string; pickup_lat: number | null; pickup_lon: number | null; dropoff_lat: number | null; dropoff_lon: number | null;
  lat: number | null; lon: number | null; recorded_at: string | Date | null; vehicle_photo: string | null;
};
const point = (lat: number | null, lon: number | null): Point | null => {
  if (lat === null || lon === null) return null;
  const p = { lat: Number(lat), lon: Number(lon) };
  return validPoint(p) ? p : null;
};

async function readLive(token: string): Promise<Row | null> {
  if (!TOKEN.test(token)) return null;
  return ((await sqlOwner()`SELECT * FROM app.public_ride_live(${token})`) as Row[])[0] ?? null;
}

export async function getLiveTrip(token: string): Promise<LiveTrip | null> {
  const r = await readLive(token);
  if (!r) return null;
  const pickup = point(r.pickup_lat, r.pickup_lon), dropoff = point(r.dropoff_lat, r.dropoff_lon);
  const car = LIVE_STATUSES.has(r.status) ? point(r.lat, r.lon) : null;
  const target = r.status === "on_board" ? dropoff : pickup;
  let route: LiveRoute | null = null;
  // Sur place : le chauffeur est arrivé, aucune durée à annoncer.
  if (car && target && r.status !== "arrived") {
    route = distanceMeters(car, target) < 60 ? { durationS: 0, source: "ign", line: [] } : await cachedRoute(car, target);
  } else if (!car && pickup && dropoff) route = await cachedRoute(pickup, dropoff);
  return {
    status: r.status, pickup, dropoff, car, route,
    recordedAt: car && r.recorded_at ? new Date(r.recorded_at).toISOString() : null,
  };
}

/** Clé de la photo du véhicule qui fait la course ; null si absente ou si la migration n'est pas appliquée. */
export async function trackingVehiclePhoto(token: string): Promise<string | null> {
  return (await readLive(token).catch(() => null))?.vehicle_photo ?? null;
}
