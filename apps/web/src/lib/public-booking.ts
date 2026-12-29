/**
 * Page de réservation publique d'un chauffeur : profil, estimation et demande du client (sans compte).
 * Le serveur recalcule toujours le prix avec la grille du chauffeur ; la base fige le prix et crée une course « brouillon ».
 */
import { createHash } from "node:crypto";
import { normalizePhone, OptionUnavailableError, parisLocalToUtc, quote, RESERVED_SLUGS, type OptionKind, type QuoteLine, type Tariff } from "@relais/shared";
import { z } from "zod";
import { sqlOwner } from "@/lib/db";
import {isAccountBookingEnabled} from "@/lib/pilot-config";
import { instantAllowed, instantDrivers } from "@/lib/instant";
import { normalizePartnerCode } from "@/lib/partners";
import { computeRoute, inFrance, type RouteSource } from "@/lib/route";

export type PublicBookingReason =
  | "not_found" | "pickup" | "dropoff" | "pickupAt" | "returnAt" | "passengers" | "luggage" | "options"
  | "clientName" | "phone" | "email" | "message" | "bot" | "too_many" | "form" | "unavailable" | "request_invalid" | "request_reused" | "account_link";

export class PublicBookingError extends Error {
  constructor(public readonly reason: PublicBookingReason) {
    super(`Réservation : ${reason}`);
    this.name = "PublicBookingError";
  }
}

export type PublicDriver = {
  slug: string;
  company: string;
  city: string | null;
  vehicleLabel: string | null;
  vehicleCategory: string | null;
  seats: number | null;
  tariff: Tariff;
  options: Partial<Record<OptionKind, number>>;
  /** Clé de la photo principale du véhicule (seau privé). */
  photoKey: string | null;
};

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MIN_LEAD_MS = 60 * 60 * 1000;
export const MIN_FILL_MS = 3000;

export async function getPublicDriver(slug: string): Promise<PublicDriver | null> {
  const s = slug.toLowerCase();
  if (!SLUG.test(s) || s.length > 60 || RESERVED_SLUGS.has(s)) return null;
  const rows = (await sqlOwner()`SELECT * FROM app.public_driver(${s})`) as {
    slug: string; company_name: string; city: string | null; vehicle_label: string | null; vehicle_category: string | null; seats: number | null;
    tariff: PublicDriver["tariff"]; options: Partial<Record<OptionKind, number>> | null; vehicle_photo?: string | null;
  }[];
  const r = rows[0];
  if (!r) return null;
  return {
    slug: r.slug, company: r.company_name, city: r.city, vehicleLabel: r.vehicle_label, vehicleCategory: r.vehicle_category,
    seats: r.seats === null ? null : Number(r.seats), tariff: r.tariff, options: r.options ?? {}, photoKey: r.vehicle_photo ?? null,
  };
}

/** Lien actuel d'un chauffeur vérifié dont `slug` est un ancien lien (redirection), sinon null. */
export async function getSlugRedirect(slug: string): Promise<string | null> {
  const s = slug.toLowerCase();
  if (!SLUG.test(s) || s.length > 60 || RESERVED_SLUGS.has(s)) return null;
  const rows = (await sqlOwner()`SELECT slug FROM app.public_slug_redirect(${s})`) as { slug: string }[];
  return rows[0]?.slug ?? null;
}

/** Nom du partenaire actif dont le code figure dans le lien (?p=…), pour « Recommandé par ». */
export async function getPublicPartner(slug: string, code: string | undefined): Promise<string | null> {
  const s = slug.toLowerCase();
  const c = normalizePartnerCode(code);
  if (!c || !SLUG.test(s) || s.length > 60 || RESERVED_SLUGS.has(s)) return null;
  const rows = (await sqlOwner()`SELECT name FROM app.public_partner(${s}, ${c})`) as { name: string }[];
  return rows[0]?.name ?? null;
}

const place = z.object({ label: z.string().trim().min(3).max(200), lon: z.number().finite(), lat: z.number().finite() });
const rideInput = z.object({
  pickup: place,
  dropoff: place,
  pickupAt: z.string(),
  passengers: z.coerce.number().int().min(1).max(8),
  luggage: z.coerce.number().int().min(0).max(10),
  options: z.record(z.string(), z.coerce.number().int().min(1).max(3)).default({}),
  /** Aller-retour : départ du retour, adresses inversées. */
  returnAt: z.string().max(16).optional(),
});
export type PublicRideInput = z.input<typeof rideInput>;
export { rideInput as publicRideSchema };

export type PublicEstimate = { totalCents: number; lines: QuoteLine[]; distanceM: number; durationS: number; routeSource: RouteSource; /** Le chauffeur est libre : la course sera confirmée dès l'envoi. */ instant?: boolean };

/** Le prix affiché est une condition d'accord, jamais le montant utilisé pour la facture. */
export class PublicQuoteChanged extends Error {
  constructor(public readonly quote: PublicEstimate) {
    super("Le prix affiché ne correspond plus au prix calculé.");
    this.name = "PublicQuoteChanged";
  }
}

function parseRide(input: unknown, driver: PublicDriver, now: Date) {
  const parsed = rideInput.safeParse(input);
  if (!parsed.success) {
    const f = parsed.error.issues[0]?.path[0];
    throw new PublicBookingError(f === "pickup" || f === "dropoff" || f === "passengers" || f === "luggage" || f === "options" ? f : "form");
  }
  const r = parsed.data;
  if (!inFrance(r.pickup)) throw new PublicBookingError("pickup");
  if (!inFrance(r.dropoff)) throw new PublicBookingError("dropoff");
  const pickupAt = parisLocalToUtc(r.pickupAt);
  if (!pickupAt || pickupAt.getTime() < now.getTime() + MIN_LEAD_MS) throw new PublicBookingError("pickupAt");
  if (driver.seats !== null && r.passengers > driver.seats) throw new PublicBookingError("passengers");
  for (const k of Object.keys(r.options)) if (!(k in driver.options)) throw new PublicBookingError("options");
  return { ...r, pickupAt, options: r.options as Partial<Record<OptionKind, number>> };
}

async function price(driver: PublicDriver, ride: ReturnType<typeof parseRide>): Promise<PublicEstimate> {
  const route = await computeRoute(ride.pickup, ride.dropoff, undefined, ride.pickupAt);
  try {
    const q = quote({ distanceM: route.distanceM, durationS: route.durationS, tariff: driver.tariff, pickupAt: ride.pickupAt, options: ride.options, optionPrices: driver.options });
    return { totalCents: q.totalCents, lines: q.lines, distanceM: route.distanceM, durationS: route.durationS, routeSource: route.source };
  } catch (e) {
    if (e instanceof OptionUnavailableError) throw new PublicBookingError("options");
    throw e;
  }
}

/** Le retour du même trajet : adresses inversées, mêmes passagers, mêmes options. */
export const returnLeg = <T extends { pickup: unknown; dropoff: unknown; pickupAt: unknown; returnAt?: string }>(r: T): Omit<T, "returnAt"> => {
  const { returnAt, ...leg } = r;
  return { ...leg, pickup: r.dropoff, dropoff: r.pickup, pickupAt: returnAt! };
};
/** Un seul prix à montrer pour les deux trajets ; le détail dit lequel. « Immédiat » seulement si les deux le sont. */
export function bothLegs<T extends { totalCents: number; lines: QuoteLine[] }>(out: T, back: T): Pick<T, "totalCents" | "lines"> {
  const name = (leg: string, l: QuoteLine): QuoteLine => ({ ...l, label: `${leg} : ${l.label.charAt(0).toLowerCase()}${l.label.slice(1)}` });
  return { totalCents: out.totalCents + back.totalCents, lines: [...out.lines.map((l) => name("Aller", l)), ...back.lines.map((l) => name("Retour", l))] };
}
/** La base laisse 15 minutes entre deux courses : un retour plus serré attend la réponse du chauffeur, il n'est jamais annoncé « immédiat ». */
const restBetween = (outAt: number, durationS: number, backAt: number) => backAt >= outAt + durationS * 1000 + 15 * 60_000;
const worstSource = (a: RouteSource, b: RouteSource): RouteSource => [a, b].includes("estimation") ? "estimation" : [a, b].includes("ign") ? "ign" : a;

type Leg = { ride: ReturnType<typeof parseRide>; est: PublicEstimate };
async function roundTrip(driver: PublicDriver, input: PublicRideInput, now: Date): Promise<{ out: Leg; back: Leg; both: PublicEstimate }> {
  const ride = parseRide(input, driver, now);
  let home: ReturnType<typeof parseRide>;
  try { home = parseRide(returnLeg(input), driver, now); } catch (e) { throw e instanceof PublicBookingError && e.reason === "pickupAt" ? new PublicBookingError("returnAt") : e; }
  await assertAvailable(driver.slug, ride.pickupAt); await assertAvailable(driver.slug, home.pickupAt);
  const [a, b] = await Promise.all([price(driver, ride), price(driver, home)]);
  if (home.pickupAt.getTime() < ride.pickupAt.getTime() + a.durationS * 1000) throw new PublicBookingError("returnAt");
  const [x, y] = await Promise.all([instantDrivers([driver], ride, { durationS: a.durationS, source: a.routeSource }), instantDrivers([driver], home, { durationS: b.durationS, source: b.routeSource })]);
  return { out: { ride, est: a }, back: { ride: home, est: b }, both: { ...bothLegs(a, b), distanceM: a.distanceM + b.distanceM, durationS: a.durationS + b.durationS, routeSource: worstSource(a.routeSource, b.routeSource), ...(x.has(driver.slug) && y.has(driver.slug) && restBetween(ride.pickupAt.getTime(), a.durationS, home.pickupAt.getTime()) ? { instant: true } : {}) } };
}
const wantsReturn = (input: unknown): input is PublicRideInput => typeof (input as { returnAt?: unknown } | null)?.returnAt === "string";

async function driverOrThrow(slug: string): Promise<PublicDriver> {
  const d = await getPublicDriver(slug);
  if (!d) throw new PublicBookingError("not_found");
  return d;
}

/** Le chauffeur a déclaré une absence à cette heure-là (congés, indisponibilité). */
async function assertAvailable(slug: string, at: Date): Promise<void> {
  const rows = (await sqlOwner()`SELECT app.public_driver_unavailable(${slug}, ${at.toISOString()}::timestamptz) AS unavailable`) as { unavailable?: boolean }[];
  if (rows[0]?.unavailable === true) throw new PublicBookingError("unavailable");
}

export async function estimatePublicRide(slug: string, input: unknown, now: Date = new Date(),networkRequested=false): Promise<PublicEstimate> {
  const driver = await driverOrThrow(slug);
  if (wantsReturn(input)) {
    if (networkRequested) throw new PublicBookingError("form");
    return (await roundTrip(driver, input, now)).both;
  }
  const ride = parseRide(input, driver, now);
  if (!networkRequested) await assertAvailable(driver.slug, ride.pickupAt);
  const est = await price(driver, ride);
  const free = !networkRequested && (await instantDrivers([driver], ride, { durationS: est.durationS, source: est.routeSource })).has(driver.slug);
  return free ? { ...est, instant: true } : est;
}

export type ComparedPrice = { cents: number; instant?: boolean } | { unavailable: true };
export type Comparison = { prices: Record<string, ComparedPrice>; distanceM: number; durationS: number; routeSource: RouteSource };
const compareInput = rideInput.pick({ pickup: true, dropoff: true, pickupAt: true, passengers: true, options: true, returnAt: true }).extend({ luggage: rideInput.shape.luggage.default(0) });

/**
 * Le prix du même trajet chez plusieurs chauffeurs, chacun avec sa grille. Un seul itinéraire est calculé.
 * Un chauffeur absent, sans place, sans l'option demandée ou introuvable n'a pas de prix. Le prix est recalculé avant l'envoi de la demande.
 */
export async function comparePublicRide(slugs: string[], input: unknown, now: Date = new Date()): Promise<Comparison> {
  const parsed = compareInput.safeParse(input);
  if (!parsed.success) throw new PublicBookingError("form");
  if (parsed.data.returnAt !== undefined) {
    const { returnAt: _, ...out } = parsed.data, [a, b] = await Promise.all([comparePublicRide(slugs, out, now), comparePublicRide(slugs, returnLeg(parsed.data), now)]);
    const outAt = Date.parse(`${out.pickupAt}Z`), backAt = Date.parse(`${parsed.data.returnAt}Z`), rested = restBetween(outAt, a.durationS, backAt);
    if (backAt < outAt + a.durationS * 1000) throw new PublicBookingError("returnAt");
    const prices: Record<string, ComparedPrice> = {};
    for (const [slug, x] of Object.entries(a.prices)) { const y = b.prices[slug]; prices[slug] = y && "cents" in x && "cents" in y ? { cents: x.cents + y.cents, ...(x.instant && y.instant && rested ? { instant: true } : {}) } : { unavailable: true }; }
    return { prices, distanceM: a.distanceM + b.distanceM, durationS: a.durationS + b.durationS, routeSource: worstSource(a.routeSource, b.routeSource) };
  }
  const ride = parsed.data, pickupAt = parisLocalToUtc(ride.pickupAt);
  if (!inFrance(ride.pickup)) throw new PublicBookingError("pickup");
  if (!inFrance(ride.dropoff)) throw new PublicBookingError("dropoff");
  if (!pickupAt || pickupAt.getTime() < now.getTime() + MIN_LEAD_MS) throw new PublicBookingError("pickupAt");
  const wanted = [...new Set(slugs)].slice(0, 12);
  const [route, drivers, away] = await Promise.all([
    computeRoute(ride.pickup, ride.dropoff, undefined, pickupAt),
    Promise.all(wanted.map((s) => getPublicDriver(s).catch(() => null))),
    sqlOwner()`SELECT s AS slug FROM unnest(${wanted}::text[]) AS s WHERE app.public_driver_unavailable(s, ${pickupAt.toISOString()}::timestamptz)`,
  ]);
  const absent = new Set((away as { slug: string }[]).map((r) => r.slug));
  const instant = await instantDrivers(drivers.filter((d) => d !== null), { ...ride, pickupAt }, route);
  const prices: Record<string, ComparedPrice> = {};
  for (const d of drivers) {
    if (!d) continue;
    const missing = Object.keys(ride.options).some((k) => !(k in d.options));
    prices[d.slug] = missing || absent.has(d.slug) || (d.seats !== null && d.seats < ride.passengers) ? { unavailable: true }
      : { cents: quote({ distanceM: route.distanceM, durationS: route.durationS, tariff: d.tariff, pickupAt, options: ride.options as Partial<Record<OptionKind, number>>, optionPrices: d.options }).totalCents, ...(instant.has(d.slug) ? { instant: true } : {}) };
  }
  return { prices, distanceM: route.distanceM, durationS: route.durationS, routeSource: route.source };
}

const contactInput = z.object({
  requestId: z.string().optional(),
  displayedQuote: z.object({ totalCents: z.number().int().nonnegative(), routeSource: z.enum(["google", "ign", "estimation"]) }).optional(),
  clientName: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30),
  email: z.union([z.literal(""), z.string().trim().email().max(120)]).default(""),
  message: z.string().trim().max(500).default(""),
  /** Message du trajet retour : son vol ou son train, puis les mêmes précisions. */
  returnMessage: z.string().trim().max(500).optional(),
  website: z.string().default(""),
  startedAt: z.string().default("0"),
  partnerCode: z.string().optional(),
  /** « qr » quand le client vient du QR code des cartes de visite ; toute autre valeur vaut « page ». */
  channel: z.string().optional(),
});
export type PublicContactInput = z.input<typeof contactInput>;
export { contactInput as publicContactSchema };

export const isPublicRequestId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);

type ReceiptRow = { reference: string; tracking_token: string | null };
const toReceipt = (row: ReceiptRow) => ({ reference: row.reference, trackingToken: row.tracking_token });

function bookingWriteError(e: unknown): never {
  const err = e as { code?: string; message?: string };
  if (err.code === "P4091") throw new PublicBookingError("account_link");
  if (err.code === "P4090") throw new PublicBookingError("request_reused");
  if (err.code === "P0002") throw new PublicBookingError("not_found");
  if (err.code === "P0001" && /Trop de demandes/.test(err.message ?? "")) throw new PublicBookingError("too_many");
  if (err.code === "P0001" && /Délai/.test(err.message ?? "")) throw new PublicBookingError("pickupAt");
  if (err.code === "P0001" && /Option/.test(err.message ?? "")) throw new PublicBookingError("options");
  throw e;
}

/** Demande du client : contrôles anti-robot, prix recalculé, course « brouillon » créée par la base. */
export async function submitPublicRequest(slug: string, input: PublicRideInput & PublicContactInput, now: Date = new Date(), linkedAccountId?: string, networkRequested = false, historyAccountId?:string): Promise<{ reference: string; trackingToken: string | null }> {
  if(historyAccountId!==undefined&&(!isAccountBookingEnabled(process.env)||linkedAccountId!==undefined||networkRequested||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(historyAccountId))))throw new PublicBookingError("account_link");
  if (networkRequested && !linkedAccountId) throw new PublicBookingError("account_link");
  if (linkedAccountId !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(linkedAccountId)) throw new PublicBookingError("account_link");
  const raw = input as Record<string, unknown>;
  if (typeof raw.website === "string" && raw.website.trim() !== "") throw new PublicBookingError("bot");
  const started = Number(raw.startedAt ?? 0);
  if (!Number.isFinite(started) || now.getTime() - started < MIN_FILL_MS) throw new PublicBookingError("bot");
  const c = contactInput.safeParse(input);
  if (!c.success) {
    const f = c.error.issues[0]?.path[0];
    throw new PublicBookingError(f === "clientName" || f === "email" || f === "message" ? f : f === "returnMessage" ? "message" : "phone");
  }
  const phone = normalizePhone(c.data.phone);
  if (!phone) throw new PublicBookingError("phone");

  const requestId = c.data.requestId;
  if(historyAccountId&&!requestId)throw new PublicBookingError("request_invalid");
  let fingerprint: string | null = null;
  const partnerCode = normalizePartnerCode(c.data.partnerCode);
  const channel = c.data.channel === "qr" ? "qr" : "page";
  if (requestId !== undefined) {
    if (!isPublicRequestId(requestId)) throw new PublicBookingError("request_invalid");
    const parsed = rideInput.safeParse(input);
    if (parsed.success) {
      // Ne pas inclure le prix recalculé : après validation SQL on doit pouvoir retrouver le reçu, même si le tarif a évolué.
      const options = Object.entries(parsed.data.options).sort(([a], [b]) => a.localeCompare(b, "en"));
      fingerprint = createHash("sha256").update(JSON.stringify([
        slug.trim().toLowerCase(), { ...parsed.data, options }, c.data.clientName, phone,
        c.data.email, c.data.message, partnerCode, channel,
        ...(linkedAccountId ? ["compte-rattache", linkedAccountId] : []),
        ...(historyAccountId ? ["compte-autonome",historyAccountId] : []),
        ...(networkRequested ? ["reseau-demande"] : []),
        ...(c.data.returnMessage !== undefined ? ["retour", c.data.returnMessage] : []),
      ])).digest("hex");
      try {
        const previous = (historyAccountId ? await sqlOwner()`SELECT * FROM app.public_booking_account_replay(${requestId}::uuid, ${fingerprint}::text, ${historyAccountId}::uuid)` : await sqlOwner()`SELECT * FROM app.public_booking_replay(${requestId}::uuid, ${fingerprint}::text)`) as ReceiptRow[];
        if (previous[0]) return toReceipt(previous[0]);
      } catch (e) {
        bookingWriteError(e);
      }
    }
  }

  const driver = await driverOrThrow(slug);
  const payloadOf = (ride: ReturnType<typeof parseRide>, est: PublicEstimate, instantOk: boolean, message: string) => ({
    slug: driver.slug,
    // La base relit l'agenda sous verrou : deux clients ne peuvent pas prendre la même heure.
    ...(instantOk ? { instantOk: true } : {}),
    ...(linkedAccountId ? { linkedAccountId } : {}),
    ...(networkRequested ? { networkRequested: true } : {}),
    clientName: c.data.clientName,
    phone,
    email: c.data.email,
    message,
    pickupLabel: ride.pickup.label, pickupLon: ride.pickup.lon, pickupLat: ride.pickup.lat,
    dropoffLabel: ride.dropoff.label, dropoffLon: ride.dropoff.lon, dropoffLat: ride.dropoff.lat,
    pickupAt: ride.pickupAt.toISOString(),
    passengers: ride.passengers,
    luggage: ride.luggage,
    vehicleCategory: driver.vehicleCategory,
    options: ride.options,
    totalCents: est.totalCents,
    distanceM: est.distanceM,
    durationS: est.durationS,
    breakdown: { lines: est.lines, routeSource: est.routeSource, channel: "page publique" },
    // Absent du JSON si le code est mal formé : la demande part sans partenaire.
    partnerCode: partnerCode ?? undefined,
    channel,
  });
  if (wantsReturn(input)) {
    if (networkRequested) throw new PublicBookingError("form");
    if (!requestId || !fingerprint) throw new PublicBookingError("request_invalid");
    const { out, back, both } = await roundTrip(driver, input, now);
    if (c.data.displayedQuote?.totalCents !== both.totalCents || c.data.displayedQuote.routeSource !== both.routeSource) throw new PublicQuoteChanged(both);
    // Les deux trajets sont confirmés tout de suite, ou le chauffeur répond aux deux.
    const sure = both.instant === true, legs = [payloadOf(out.ride, out.est, sure, c.data.message), payloadOf(back.ride, back.est, sure, c.data.returnMessage ?? c.data.message)].map((x) => JSON.stringify(x));
    try {
      const rows = (await sqlOwner()`SELECT * FROM app.public_round_trip_once(${requestId}::uuid, ${fingerprint}::text, ${legs[0]}::jsonb, ${legs[1]}::jsonb, ${historyAccountId ?? null}::uuid)`) as ReceiptRow[];
      if (rows[0]) return toReceipt(rows[0]);
      throw new Error("Reçu de réservation indisponible");
    } catch (e) { bookingWriteError(e); }
  }
  const ride = parseRide(input, driver, now);
  if (!networkRequested) await assertAvailable(driver.slug, ride.pickupAt);
  const est = await price(driver, ride);
  if (c.data.displayedQuote?.totalCents !== est.totalCents || c.data.displayedQuote.routeSource !== est.routeSource) {
    throw new PublicQuoteChanged(est);
  }
  const payload = payloadOf(ride, est, !networkRequested && (await instantAllowed(driver, ride.pickup, est.routeSource)), c.data.message);
  if (requestId && fingerprint) {
    try {
      const once = (historyAccountId ? await sqlOwner()`SELECT * FROM app.public_booking_account_once(${requestId}::uuid, ${fingerprint}::text, ${JSON.stringify(payload)}::jsonb, ${historyAccountId}::uuid)` : await sqlOwner()`SELECT * FROM app.public_booking_request_once(${requestId}::uuid, ${fingerprint}::text, ${JSON.stringify(payload)}::jsonb)`) as ReceiptRow[];
      if (once[0]) return toReceipt(once[0]);
      throw new Error("Reçu de réservation indisponible");
    } catch (e) {
      bookingWriteError(e);
    }
  }

  if(historyAccountId)throw new PublicBookingError("request_invalid");
  // Compatibilité pour les appels serveur qui n'utilisent pas le formulaire web.
  let rows: { booking_id: string; reference: string }[];
  try {
    rows = (await sqlOwner()`SELECT * FROM app.public_booking_request(${JSON.stringify(payload)}::jsonb)`) as typeof rows;
  } catch (e) {
    bookingWriteError(e);
  }
  const { booking_id, reference } = rows[0]!;
  // Lien de suivi du client (/suivi/<jeton>) : lu après coup, la demande est déjà enregistrée.
  const t = (await sqlOwner()`SELECT tracking_token FROM app.bookings WHERE id = ${booking_id}`) as { tracking_token: string }[] | undefined;
  return { reference, trackingToken: t?.[0]?.tracking_token ?? null };
}
