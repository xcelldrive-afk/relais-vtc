/**
 * Devis en ligne.
 * - Côté chauffeur (createQuote, getBookingQuote) : session du chauffeur, sous RLS.
 * - Côté client (getPublicQuote, acceptQuote) : sans compte ; le serveur appelle les fonctions de la base avec le rôle
 *   propriétaire. Le jeton est vérifié dans sa forme avant toute requête ; la base ne garde que son empreinte.
 */
import type { OptionKind, VehicleCategory } from "@relais/shared";
import { sqlOwner, withUser } from "@/lib/db";

export const QUOTE_TOKEN = /^[A-Za-z0-9_-]{32}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type QuoteErrorReason = "not_found" | "expired" | "revoked" | "not_quotable";

export class QuoteError extends Error {
  constructor(public readonly reason: QuoteErrorReason) {
    super(`Devis : ${reason}`);
    this.name = "QuoteError";
  }
}

export type PublicQuote = {
  state: "open" | "accepted" | "expired" | "revoked";
  bookingId: string;
  company: string;
  driverPhone: string | null;
  clientName: string | null;
  pickupAddress: string;
  dropoffAddress: string;
  pickupAt: Date;
  passengers: number;
  luggage: number;
  vehicleCategory: VehicleCategory;
  options: Partial<Record<OptionKind, number>>;
  totalCents: number;
  expiresAt: Date;
  acceptedAt: Date | null;
  reservationNumber: string | null;
};

export type BookingQuote = {
  expiresAt: Date;
  acceptedAt: Date | null;
  revoked: boolean;
  orderNumber: string | null;
  reservationNumber: string | null;
};

/** Adresse du site : la variable si elle est définie, sinon celle de la page en cours (jamais un lien relatif). */
const siteUrl = (fallback?: string) => (process.env.NEXT_PUBLIC_SITE_URL || fallback || "").replace(/\/$/, "");

export async function createQuote(driverId: string, bookingId: string, baseUrl?: string): Promise<{ url: string; expiresAt: Date; company: string }> {
  if (!UUID.test(bookingId)) throw new QuoteError("not_quotable");
  let rows: unknown;
  let me: unknown;
  try {
    [rows, me] = await withUser(driverId, (sql) => [
      sql`SELECT token, expires_at FROM app.create_quote(${bookingId}::uuid)`,
      sql`SELECT company_name FROM app.drivers WHERE id = ${driverId}`,
    ]);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "42501" || code === "P0001") throw new QuoteError("not_quotable");
    throw e;
  }
  const r = (rows as { token: string; expires_at: string | Date }[])[0]!;
  const company = (me as { company_name: string }[])[0]?.company_name ?? "";
  return { url: `${siteUrl(baseUrl)}/devis/${r.token}`, expiresAt: new Date(r.expires_at), company };
}

export async function getBookingQuote(driverId: string, bookingId: string): Promise<BookingQuote | null> {
  if (!UUID.test(bookingId)) return null;
  const [quotes, docs] = await withUser(driverId, (sql) => [
    sql`SELECT expires_at, accepted_at, revoked_at FROM app.quotes WHERE booking_id = ${bookingId}
        ORDER BY (accepted_at IS NOT NULL) DESC, (revoked_at IS NULL) DESC, created_at DESC,id DESC LIMIT 1`,
    sql`SELECT kind, number FROM app.documents WHERE booking_id = ${bookingId} AND kind IN ('bon_commande', 'bon_reservation')
        ORDER BY issued_at DESC`,
  ]);
  const q = (quotes as { expires_at: string | Date; accepted_at: string | Date | null; revoked_at: string | Date | null }[])[0];
  if (!q) return null;
  const d = docs as { kind: string; number: string }[];
  return {
    expiresAt: new Date(q.expires_at),
    acceptedAt: q.accepted_at ? new Date(q.accepted_at) : null,
    revoked: q.revoked_at !== null,
    orderNumber: d.find((x) => x.kind === "bon_commande")?.number ?? null,
    reservationNumber: d.find((x) => x.kind === "bon_reservation")?.number ?? null,
  };
}

type PublicRow = {
  state: PublicQuote["state"]; booking_id: string; company_name: string; driver_phone: string | null; client_name: string | null;
  pickup_address: string; dropoff_address: string; pickup_at: string | Date; passengers: number; luggage: number;
  vehicle_category: VehicleCategory; options: Partial<Record<OptionKind, number>> | null; total_cents: string | number;
  expires_at: string | Date; accepted_at: string | Date | null; reservation_number: string | null;
};

export async function getPublicQuote(token: string): Promise<PublicQuote | null> {
  if (!QUOTE_TOKEN.test(token)) return null;
  const rows = (await sqlOwner()`SELECT * FROM app.quote_public(${token})`) as PublicRow[];
  const r = rows[0];
  if (!r) return null;
  return {
    state: r.state, bookingId: r.booking_id, company: r.company_name, driverPhone: r.driver_phone, clientName: r.client_name,
    pickupAddress: r.pickup_address, dropoffAddress: r.dropoff_address, pickupAt: new Date(r.pickup_at),
    passengers: Number(r.passengers), luggage: Number(r.luggage), vehicleCategory: r.vehicle_category, options: r.options ?? {},
    totalCents: Number(r.total_cents), expiresAt: new Date(r.expires_at), acceptedAt: r.accepted_at ? new Date(r.accepted_at) : null,
    reservationNumber: r.reservation_number,
  };
}

export type QuoteLeg = { isReturn: boolean; pickupAddress: string; dropoffAddress: string; pickupAt: Date; totalCents: number; accepted: boolean; reservationNumber: string | null };
/** L'autre trajet d'un aller-retour (migration 0123). `null` : devis simple, ou autre trajet déjà réglé à part. */
export async function getQuoteOtherLeg(token: string): Promise<QuoteLeg | null> {
  if (!QUOTE_TOKEN.test(token)) return null;
  try {
    const [r] = (await sqlOwner()`SELECT * FROM app.quote_other_leg(${token})`) as { is_return: boolean; pickup_address: string; dropoff_address: string; pickup_at: string | Date; total_cents: string | number; accepted: boolean; reservation_number: string | null }[];
    return r ? { isReturn: r.is_return, pickupAddress: r.pickup_address, dropoffAddress: r.dropoff_address, pickupAt: new Date(r.pickup_at), totalCents: Number(r.total_cents), accepted: r.accepted, reservationNumber: r.reservation_number } : null;
  } catch (e) {
    if ((e as { code?: string }).code === "42883") return null;
    throw e;
  }
}

export type QuoteVehicle = { isReturn: boolean; position: number; pickupAddress: string; dropoffAddress: string; pickupAt: Date; passengers: number; luggage: number; options: Partial<Record<OptionKind, number>>; totalCents: number; accepted: boolean; reservationNumber: string | null };
/** Tous les véhicules d'un groupe, celui du lien compris (migration 0124). Vide : devis simple. */
export async function getQuoteGroup(token: string): Promise<QuoteVehicle[]> {
  if (!QUOTE_TOKEN.test(token)) return [];
  try {
    return ((await sqlOwner()`SELECT * FROM app.quote_ride_group(${token})`) as { is_return: boolean; position: number; pickup_address: string; dropoff_address: string; pickup_at: string | Date; passengers: number; luggage: number; options: Partial<Record<OptionKind, number>> | null; total_cents: string | number; accepted: boolean; reservation_number: string | null }[]).map((r) => ({
      isReturn: r.is_return, position: Number(r.position), pickupAddress: r.pickup_address, dropoffAddress: r.dropoff_address, pickupAt: new Date(r.pickup_at), passengers: Number(r.passengers), luggage: Number(r.luggage),
      options: r.options ?? {}, totalCents: Number(r.total_cents), accepted: r.accepted, reservationNumber: r.reservation_number,
    }));
  } catch (e) {
    if ((e as { code?: string }).code === "42883") return [];
    throw e;
  }
}

/** Sans `total`, un seul trajet est accepté. Avec lui, l’aller-retour ou tout le groupe, et seulement au prix affiché. */
export async function acceptQuote(token: string, total?: number, group = false): Promise<{ bookingId: string; orderNumber: string; reservationNumber: string; acceptedAt: Date }> {
  if (!QUOTE_TOKEN.test(token)) throw new QuoteError("not_found");
  let rows: { booking_id: string; order_number: string; reservation_number: string; accepted_at: string | Date }[];
  try {
    rows = (total === undefined ? await sqlOwner()`SELECT * FROM app.accept_quote(${token})` : group ? await sqlOwner()`SELECT * FROM app.accept_group_quote(${token}, ${total}::bigint)` : await sqlOwner()`SELECT * FROM app.accept_round_trip_quote(${token}, ${total}::bigint)`) as typeof rows;
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0002") throw new QuoteError("not_found");
    if (code === "P0001") throw new QuoteError("expired");
    throw e;
  }
  const r = rows[0]!;
  return { bookingId: r.booking_id, orderNumber: r.order_number, reservationNumber: r.reservation_number, acceptedAt: new Date(r.accepted_at) };
}
