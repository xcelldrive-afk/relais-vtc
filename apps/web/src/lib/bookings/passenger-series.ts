import "server-only";
/**
 * Trajet répété par le passager (migration 0121). Il part d'une course déjà faite ou confirmée depuis son compte : mêmes adresses, mêmes options, même chauffeur.
 * Chaque date a son prix, recalculé ici, et sa propre course. Rien n'est réservé sans que le client ait vu la liste et le total.
 */
import { createHash } from "node:crypto";
import { OptionUnavailableError, parisLocalToUtc, quote, toParisLocal, type OptionKind } from "@relais/shared";
import { passengerClientLink } from "@/lib/client-links";
import { sqlOwner, withUser } from "@/lib/db";
import { instantAllowed } from "@/lib/instant";
import { isAccountBookingEnabled } from "@/lib/pilot-config";
import { getPublicDriver, isPublicRequestId, type PublicDriver } from "@/lib/public-booking";
import { MAX_RIDES, repeatDates } from "@/lib/repeat-dates";
import { computeRoute, type Route } from "@/lib/route";

export type SeriesReason = "source" | "driver" | "choice" | "route" | "changed" | "too_many" | "reused" | "none" | "overlap";
export class SeriesError extends Error { constructor(readonly reason: SeriesReason) { super(reason); this.name = "SeriesError"; } }

type Place = { label: string; lon: number; lat: number };
export type RepeatSource = {
  reference: string; slug: string; company: string; pickup: Place; dropoff: Place; pickupAt: string; passengers: number; luggage: number;
  options: Partial<Record<OptionKind, number>>; clientName: string; phone: string; email: string; booked: number[];
};
/** « free » : confirmée dès l'envoi. « ask » : le chauffeur répond. « away » : absent. « booked » : déjà réservée. */
export type SeriesRide = { at: string; cents: number; status: "free" | "ask" | "away" | "booked" };
const REFERENCE = /^RV-\d{4}-\d{6}$/;

export async function repeatSource(userId: string, reference: unknown): Promise<RepeatSource | null> {
  if (typeof reference !== "string" || !REFERENCE.test(reference)) return null;
  const [rows] = await withUser(userId, (sql) => [sql`SELECT * FROM app.passenger_repeat_source(${reference})`]);
  const r = (rows as Record<string, never>[])[0] as unknown as {
    slug: string; company: string; pickup_label: string; pickup_lon: number; pickup_lat: number; dropoff_label: string; dropoff_lon: number; dropoff_lat: number; pickup_at: string | Date;
    passengers: number; luggage: number; options: Partial<Record<OptionKind, number>>; client_name: string; phone: string; email: string | null; booked: (string | Date)[] | null;
  } | undefined;
  return r ? {
    reference, slug: r.slug, company: r.company, pickup: { label: r.pickup_label, lon: Number(r.pickup_lon), lat: Number(r.pickup_lat) }, dropoff: { label: r.dropoff_label, lon: Number(r.dropoff_lon), lat: Number(r.dropoff_lat) },
    pickupAt: toParisLocal(new Date(r.pickup_at)), passengers: Number(r.passengers), luggage: Number(r.luggage), options: r.options ?? {}, clientName: r.client_name, phone: r.phone, email: r.email ?? "",
    booked: (r.booked ?? []).map((b) => new Date(b).getTime()),
  } : null;
}

/** Le chauffeur est-il toujours réservable depuis ce compte ? Un compte rattaché ne réserve que chez son chauffeur. */
async function driverFor(userId: string, src: RepeatSource): Promise<{ driver: PublicDriver; linked: boolean }> {
  const [driver, link] = await Promise.all([getPublicDriver(src.slug), passengerClientLink(userId)]);
  if (!driver || driver.slug !== src.slug || (link ? link.slug !== src.slug : !isAccountBookingEnabled(process.env))) throw new SeriesError("driver");
  if (driver.seats !== null && src.passengers > driver.seats) throw new SeriesError("driver");
  return { driver, linked: !!link };
}
/** Un seul itinéraire pour toute la série : mêmes adresses, même heure. Un trajet estimé à vol d'oiseau ne donne pas un prix sûr. */
async function routeFor(src: RepeatSource, first: Date): Promise<Route> {
  const route = await computeRoute(src.pickup, src.dropoff, undefined, first);
  if (route.source === "estimation") throw new SeriesError("route");
  return route;
}
function centsAt(driver: PublicDriver, src: RepeatSource, route: Route, at: Date) {
  try {
    return quote({ distanceM: route.distanceM, durationS: route.durationS, tariff: driver.tariff, pickupAt: at, options: src.options, optionPrices: driver.options });
  } catch (e) { if (e instanceof OptionUnavailableError) throw new SeriesError("driver"); throw e; }
}

export async function previewSeries(userId: string, reference: unknown, choice: { days: unknown; weeks: unknown; time: unknown }, now: Date = new Date()): Promise<SeriesRide[]> {
  const src = await repeatSource(userId, reference);
  if (!src) throw new SeriesError("source");
  const dates = repeatDates(src.pickupAt, toParisLocal(now), choice);
  if (!dates) throw new SeriesError("choice");
  return priceDates(userId, src, dates);
}
async function priceDates(userId: string, src: RepeatSource, dates: string[]): Promise<SeriesRide[]> {
  const at = dates.map((d) => parisLocalToUtc(d)).filter((d): d is Date => d !== null);
  if (at.length !== dates.length || at.length === 0) throw new SeriesError("choice");
  const { driver } = await driverFor(userId, src), route = await routeFor(src, at[0]!), near = await instantAllowed(driver, src.pickup, route.source), iso = at.map((d) => d.toISOString());
  const rows = (await sqlOwner()`SELECT x.i::int AS i, app.public_driver_unavailable(${driver.slug}, x.t) AS away, ${near}::boolean AND EXISTS (SELECT 1 FROM app.public_instant(ARRAY[${driver.slug}]::text[], x.t, ${Math.round(route.durationS)}::int,
    ${src.pickup.lon}::float8, ${src.pickup.lat}::float8, ${src.dropoff.lon}::float8, ${src.dropoff.lat}::float8, ${src.passengers}::int, ${src.luggage}::int)) AS free
    FROM unnest(${iso}::timestamptz[]) WITH ORDINALITY AS x(t, i) ORDER BY x.i`) as { i: number; away: boolean; free: boolean }[];
  return dates.map((d, k) => {
    const r = rows[k], t = at[k]!.getTime();
    // Une course déjà réservée à moins de deux heures : la même, le plus souvent.
    const status = src.booked.some((b) => Math.abs(b - t) < 2 * 3600_000) ? "booked" : r?.away !== false ? "away" : r.free ? "free" : "ask";
    return { at: d, cents: centsAt(driver, src, route, at[k]!).totalCents, status };
  });
}

export class SeriesChanged extends SeriesError { constructor(readonly rides: SeriesRide[]) { super("changed"); } }

/** Réserve exactement les dates choisies, aux prix montrés. Le même envoi répété redonne les mêmes courses. */
export async function bookSeries(userId: string, input: { reference: unknown; requestId: unknown; rides: unknown }, now: Date = new Date()): Promise<{ count: number; confirmed: number }> {
  if (typeof input.requestId !== "string" || !isPublicRequestId(input.requestId)) throw new SeriesError("choice");
  if (!Array.isArray(input.rides) || input.rides.length === 0) throw new SeriesError("none");
  const wanted = input.rides as { at?: unknown; cents?: unknown }[];
  if (wanted.length > MAX_RIDES || !wanted.every((r) => r && typeof r.at === "string" && Number.isInteger(r.cents)) || new Set(wanted.map((r) => r.at)).size !== wanted.length) throw new SeriesError("choice");
  const shown = (wanted as { at: string; cents: number }[]).slice().sort((a, b) => a.at.localeCompare(b.at));
  const fingerprint = createHash("sha256").update(JSON.stringify([input.reference, shown.map((r) => [r.at, r.cents])])).digest("hex");
  const src = await repeatSource(userId, input.reference);
  if (!src) throw new SeriesError("source");
  const again = (await sqlOwner()`SELECT s.booking_id FROM app.booking_series s WHERE s.series_id = ${input.requestId}::uuid LIMIT 1`) as unknown[];
  let rides: object[] = [{}];
  if (again.length === 0) {
    if (shown.some((r) => { const t = parisLocalToUtc(r.at); return !t || t <= now; })) throw new SeriesError("choice");
    const fresh = await priceDates(userId, src, shown.map((r) => r.at));
    if (fresh.some((f, i) => f.cents !== shown[i]!.cents || f.status === "away" || f.status === "booked")) throw new SeriesChanged(fresh);
    const { driver, linked } = await driverFor(userId, src), route = await routeFor(src, parisLocalToUtc(shown[0]!.at)!), near = await instantAllowed(driver, src.pickup, route.source);
    rides = shown.map((r) => {
      const at = parisLocalToUtc(r.at)!, q = centsAt(driver, src, route, at);
      if (q.totalCents !== r.cents) throw new SeriesChanged(fresh);
      return {
        slug: driver.slug, ...(near ? { instantOk: true } : {}), ...(linked ? { linkedAccountId: userId } : {}), clientName: src.clientName, phone: src.phone, email: src.email, message: "",
        pickupLabel: src.pickup.label, pickupLon: src.pickup.lon, pickupLat: src.pickup.lat, dropoffLabel: src.dropoff.label, dropoffLon: src.dropoff.lon, dropoffLat: src.dropoff.lat,
        pickupAt: at.toISOString(), passengers: src.passengers, luggage: src.luggage, vehicleCategory: driver.vehicleCategory, options: src.options, totalCents: q.totalCents,
        distanceM: route.distanceM, durationS: route.durationS, breakdown: { lines: q.lines, routeSource: route.source, channel: "trajet répété" }, channel: "page",
      };
    });
  }
  try {
    const rows = (await sqlOwner()`SELECT * FROM app.public_booking_series(${input.requestId}::uuid, ${userId}::uuid, ${fingerprint}::text, ${src.reference}::text, ${JSON.stringify(rides)}::jsonb)`) as { instant: boolean }[];
    return { count: rows.length, confirmed: rows.filter((r) => r.instant).length };
  } catch (e) {
    const err = e as { code?: string; message?: string };
    if (err.code === "P4090") throw new SeriesError("reused");
    if (err.code === "P4129") throw new SeriesError("overlap");
    if (err.code === "P0002" || err.code === "P4091") throw new SeriesError("driver");
    if (err.code === "P0001") throw new SeriesError(/Trop/.test(err.message ?? "") ? "too_many" : "choice");
    throw e;
  }
}
