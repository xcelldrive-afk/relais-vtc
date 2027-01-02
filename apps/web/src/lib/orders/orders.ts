import "server-only";
import { bookingLocalToUtc } from "@/lib/booking-local-time";
/**
 * Course confirmée tout de suite par XCELL, puis proposée en même temps aux chauffeurs les plus proches (migration 0118).
 * Le serveur recalcule toujours le prix ; la base refuse si le service est fermé, si le tarif manque ou si le délai est trop court.
 */
import { createHash } from "node:crypto";
import { normalizePhone, OptionUnavailableError, type OptionKind, type QuoteLine } from "@relais/shared";
import { sqlOwner } from "@/lib/db";
import { bothLegs, returnLeg } from "@/lib/round-trip-legs";
import { isPublicRequestId, MIN_FILL_MS, PublicBookingError, publicContactSchema, publicRideSchema, type PublicRideInput } from "@/lib/public-booking";
import { computeRoute, inFrance, type RouteSource } from "@/lib/route";
import { departmentAt, rankNear, zonesFor, type Base, type Near } from "./near";
import { needsVan, quoteZone, type ZoneTariff } from "./pricing";

const TOKEN = /^[A-Za-z0-9_-]{24}$/;
type Zone = { zone: string; tariff: ZoneTariff; nearH: number; farH: number; radiusKm: number };

export type OrderQuote = { totalCents: number; lines: QuoteLine[]; options: Partial<Record<OptionKind, number>>; van: boolean };
/** « closed » : service fermé, sans tarif pour la zone, ou trajet non calculé. Rien n'est alors montré au client. */
export type OrderOffer = { ok: true; quote: OrderQuote } | { ok: false; reason: "closed" } | { ok: false; reason: "soon"; hours: number };

async function zoneAt(pickup: { label: string; lon: number; lat: number }): Promise<Zone | null> {
  const [r] = (await sqlOwner()`SELECT * FROM app.public_zone_tariff(${zonesFor(departmentAt(pickup))}::text[])`) as { zone: string; tariff: ZoneTariff; near_h: number; far_h: number; radius_km: number }[];
  return r ? { zone: r.zone, tariff: r.tariff, nearH: Number(r.near_h), farH: Number(r.far_h), radiusKm: Number(r.radius_km) } : null;
}

/** Service ouvert et tarif saisi pour l'une de ces zones (« France entière » par défaut) : une réservation y est possible sans chauffeur sur place. Une panne, ou une base sans 0118, répond non. */
export async function ordersOpen(zones: readonly string[] = ["france"]): Promise<boolean> {
  try { return ((await sqlOwner()`SELECT zone FROM app.public_zone_tariff(${[...zones]}::text[])`) as unknown[]).length > 0; } catch { return false; }
}
export const ordersOpenIn = (department: string): Promise<boolean> => ordersOpen(zonesFor(department));

export async function nearDriversOf(pickup: { lon: number; lat: number }, radiusKm: number): Promise<Near[]> {
  const bases = (await sqlOwner()`SELECT * FROM app.order_drivers()`) as Base[];
  return rankNear(pickup, bases.map((b) => ({ ...b, cities: b.cities ?? [] })), radiusKm).slice(0, 60);
}

function parse(input: unknown, now: Date) {
  const p = publicRideSchema.safeParse(input);
  if (!p.success) { const f = p.error.issues[0]?.path[0]; throw new PublicBookingError(f === "pickup" || f === "dropoff" || f === "passengers" || f === "luggage" || f === "options" ? f : "form"); }
  if (!inFrance(p.data.pickup)) throw new PublicBookingError("pickup");
  if (!inFrance(p.data.dropoff)) throw new PublicBookingError("dropoff");
  const at = bookingLocalToUtc(p.data.pickupAt);
  if (!at || at <= now) throw new PublicBookingError("pickupAt");
  return { ...p.data, at, options: p.data.options as Partial<Record<OptionKind, number>> };
}

async function price(input: unknown, now: Date) {
  const ride = parse(input, now), zone = await zoneAt(ride.pickup);
  if (!zone) return null;
  const route = await computeRoute(ride.pickup, ride.dropoff, undefined, ride.at);
  // Un trajet estimé à vol d'oiseau ne donne pas un prix sûr : aucune confirmation sur cette base.
  if (route.source === "estimation") return null;
  try {
    const q = quoteZone(zone.tariff, { ...route, pickupAt: ride.at, passengers: ride.passengers, luggage: ride.luggage, options: ride.options });
    return { ride, zone, route, quote: { totalCents: q.totalCents, lines: q.lines, options: zone.tariff.options, van: needsVan(ride.passengers, ride.luggage) } satisfies OrderQuote };
  } catch (e) {
    if (e instanceof OptionUnavailableError) throw new PublicBookingError("options");
    throw e;
  }
}

const wantsReturn = (input: unknown): input is PublicRideInput & { returnAt: string; displayedTotal?: unknown } => typeof (input as { returnAt?: unknown } | null)?.returnAt === "string";
/** Une option n'est proposée pour un aller-retour que si elle l'est des deux côtés ; son prix est celui des deux trajets. */
function bothQuotes(a: OrderQuote, b: OrderQuote): OrderQuote {
  const options = Object.fromEntries(Object.entries(a.options).filter(([k]) => k in b.options).map(([k, c]) => [k, c + b.options[k as OptionKind]!])) as OrderQuote["options"];
  return { ...bothLegs(a, b), options, van: a.van };
}
async function legsOf(input: PublicRideInput & { returnAt: string }, now: Date) {
  const { returnAt: _, ...out } = input, home = returnLeg(input);
  const outbound = parse(out, now);
  let back: ReturnType<typeof parse>;
  try { back = parse(home, now); } catch (e) { throw e instanceof PublicBookingError && e.reason === "pickupAt" ? new PublicBookingError("returnAt") : e; }
  if (back.at.getTime() < outbound.at.getTime()) throw new PublicBookingError("returnAt");
  const [a, b] = await Promise.all([price(out, now), price(home, now)]);
  if (a && b && b.ride.at.getTime() < a.ride.at.getTime() + a.route.durationS * 1000) throw new PublicBookingError("returnAt");
  return a && b ? { a, b } : null;
}

/** Vérifie le délai et la disponibilité sur le prix déjà calculé pour ce trajet.
 * Pas de stockage inter-requêtes : la confirmation refait ses propres calculs.
 */
async function offerFromPrice(p:NonNullable<Awaited<ReturnType<typeof price>>>,now:Date):Promise<OrderOffer>{
  const hours = (p.ride.at.getTime() - now.getTime()) / 3600_000;
  if (hours < p.zone.nearH) return { ok: false, reason: "soon", hours: p.zone.nearH };
  if (hours < p.zone.farH) {
    const near = (await nearDriversOf(p.ride.pickup, p.zone.radiusKm)).map((n) => n.slug), { pickup, dropoff } = p.ride;
    const free = near.length === 0 ? [] : (await sqlOwner()`SELECT slug FROM app.order_free_drivers(${near}::text[], ${p.ride.at.toISOString()}::timestamptz, ${Math.round(p.route.durationS)}::int,
      ${pickup.lon}::float8, ${pickup.lat}::float8, ${dropoff.lon}::float8, ${dropoff.lat}::float8, ${p.ride.passengers}::int, ${p.ride.luggage}::int, ${JSON.stringify(p.ride.options)}::jsonb)`) as unknown[];
    if (free.length === 0) return { ok: false, reason: "soon", hours: p.zone.farH };
  }
  return { ok: true, quote: p.quote };
}

/** Ce que voit le client avant de réserver. Près d'un chauffeur libre, le délai est court ; sinon XCELL garde le temps d'en trouver un. */
export async function orderOffer(input: unknown, now: Date = new Date()): Promise<OrderOffer> {
  if (wantsReturn(input)) {
    const legs = await legsOf(input, now);
    if (!legs) return { ok: false, reason: "closed" };
    // legsOf a déjà calculé les deux routes et vérifié la chronologie réelle.
    const [a,b]=await Promise.all([offerFromPrice(legs.a,now),offerFromPrice(legs.b,now)]);
    return !a.ok ? a : !b.ok ? b : { ok: true, quote: bothQuotes(a.quote, b.quote) };
  }
  const p = await price(input, now);
  return p?offerFromPrice(p,now):{ok:false,reason:"closed"};
}

export class OrderPriceChanged extends Error {
  constructor(public readonly quote: OrderQuote) { super("Le prix a changé"); this.name = "OrderPriceChanged"; }
}

export async function placeOrder(input: Record<string, unknown>, now: Date = new Date()): Promise<{ reference: string; trackingToken: string }> {
  if (typeof input.website === "string" && input.website.trim() !== "") throw new PublicBookingError("bot");
  const started = Number(input.startedAt ?? 0);
  if (!Number.isFinite(started) || now.getTime() - started < MIN_FILL_MS) throw new PublicBookingError("bot");
  const c = publicContactSchema.safeParse(input);
  if (!c.success) { const f = c.error.issues[0]?.path[0]; throw new PublicBookingError(f === "clientName" || f === "email" || f === "message" ? f : "phone"); }
  const phone = normalizePhone(c.data.phone), requestId = c.data.requestId;
  if (!phone) throw new PublicBookingError("phone");
  if (!requestId || !isPublicRequestId(requestId)) throw new PublicBookingError("request_invalid");
  const raw = publicRideSchema.safeParse(input);
  const fingerprint = createHash("sha256").update(JSON.stringify([raw.success ? raw.data : null, c.data.clientName, phone, c.data.email, c.data.message, ...(c.data.returnMessage !== undefined ? ["retour", c.data.returnMessage] : [])])).digest("hex");
  try {
    const [done] = (await sqlOwner()`SELECT * FROM app.order_receipt(${requestId}::uuid, ${fingerprint}::text)`) as { reference: string; tracking_token: string }[];
    if (done) return { reference: done.reference, trackingToken: done.tracking_token };
    const payload = async ({ ride, zone, route, quote }: NonNullable<Awaited<ReturnType<typeof price>>>, message: string) => JSON.stringify({
      requestId, fingerprint, zone: zone.zone, clientName: c.data.clientName, phone, email: c.data.email, message,
      pickupLabel: ride.pickup.label, pickupLon: ride.pickup.lon, pickupLat: ride.pickup.lat, dropoffLabel: ride.dropoff.label, dropoffLon: ride.dropoff.lon, dropoffLat: ride.dropoff.lat,
      pickupAt: ride.at.toISOString(), passengers: ride.passengers, luggage: ride.luggage, options: ride.options, vehicleCategory: quote.van ? "van" : "berline",
      totalCents: quote.totalCents, distanceM: Math.round(route.distanceM), durationS: Math.round(route.durationS),
      breakdown: { lines: quote.lines, routeSource: route.source satisfies RouteSource, zone: zone.zone, channel: "course XCELL" }, near: await nearDriversOf(ride.pickup, zone.radiusKm),
    });
    let row: { reference: string; tracking_token: string } | undefined;
    if (wantsReturn(input)) {
      const legs = await legsOf(input, now);
      if (!legs) throw new PublicBookingError("unavailable");
      const both = bothQuotes(legs.a.quote, legs.b.quote);
      if (Number(input.displayedTotal) !== both.totalCents) throw new OrderPriceChanged(both);
      [row] = (await sqlOwner()`SELECT * FROM app.place_round_trip(${await payload(legs.a, c.data.message)}::jsonb, ${await payload(legs.b, c.data.returnMessage ?? c.data.message)}::jsonb)`) as { reference: string; tracking_token: string }[];
    } else {
      const p = await price(input, now);
      if (!p) throw new PublicBookingError("unavailable");
      if (Number(input.displayedTotal) !== p.quote.totalCents) throw new OrderPriceChanged(p.quote);
      [row] = (await sqlOwner()`SELECT * FROM app.place_order(${await payload(p, c.data.message)}::jsonb)`) as { reference: string; tracking_token: string }[];
    }
    return { reference: row!.reference, trackingToken: row!.tracking_token };
  } catch (e) {
    const err = e as { code?: string; message?: string };
    if (err.code === "P4090") throw new PublicBookingError("request_reused");
    if (err.code === "P0118") throw new PublicBookingError("unavailable");
    if (err.code === "P0001") throw new PublicBookingError(/Trop/.test(err.message ?? "") ? "too_many" : /Délai/.test(err.message ?? "") ? "pickupAt" : "phone");
    throw e;
  }
}

export type External = { company: string; phone: string; vehicle: string; plate?: string | null };
export type PublicOrder = { reference: string; status: "searching" | "external" | "done" | "cancelled"; pickupAt: Date; pickupAddress: string; dropoffAddress: string; totalCents: number; external: External | null; canCancel: boolean };

/** Suivi tant que la course n'est pas chez un chauffeur du réseau. Ensuite le même lien ouvre la course (getTracking). */
export async function getPublicOrder(token: string): Promise<PublicOrder | null> {
  if (!TOKEN.test(token)) return null;
  let rows: { reference: string; status: PublicOrder["status"]; pickup_at: string | Date; pickup_address: string; dropoff_address: string; total_cents: string | number; external: External | null; can_cancel: boolean }[];
  try { rows = (await sqlOwner()`SELECT * FROM app.public_order(${token})`) as typeof rows; } catch (e) { if ((e as { code?: string }).code === "42883") return null; throw e; }
  const r = rows[0];
  return r ? { reference: r.reference, status: r.status, pickupAt: new Date(r.pickup_at), pickupAddress: r.pickup_address, dropoffAddress: r.dropoff_address, totalCents: Number(r.total_cents), external: r.external, canCancel: r.can_cancel } : null;
}

/** false : trop tard, ou course déjà chez un chauffeur. */
export async function cancelPublicOrder(token: string): Promise<boolean> {
  if (!TOKEN.test(token)) return false;
  try { await sqlOwner()`SELECT app.public_cancel_order(${token})`; return true; } catch (e) { if (["P0001", "P0002"].includes((e as { code?: string }).code ?? "")) return false; throw e; }
}

/** Relances de XCELL pour les courses encore sans chauffeur. */
export async function followOrders(): Promise<number> {
  try { const [r] = (await sqlOwner()`SELECT app.follow_orders() AS n`) as { n: number }[]; return Number(r?.n ?? 0); } catch (e) { if ((e as { code?: string }).code === "42883") return 0; throw e; }
}
