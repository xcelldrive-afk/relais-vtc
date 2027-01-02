/**
 * Enregistre une course du chauffeur pour son client : prix recalculé côté serveur et figé, course confirmée
 * (ou au statut « devis » si le client doit d'abord accepter le devis en ligne).
 * Une seule transaction (Neon HTTP, non interactive) : les identifiants sont générés ici.
 * Ordre imposé par les déclencheurs : course « draft » sans prix → passager, options → prix → lien du prix → confirmation.
 */
import { randomUUID } from "node:crypto";
import { normalizePhone, OptionUnavailableError, parisLocalToUtc, type OptionKind } from "@relais/shared";
import { z } from "zod";
import { priceRide } from "@/lib/bookings/price";
import { withUser } from "@/lib/db";
import type { Route } from "@/lib/route";

const OPTION_KINDS = ["baby_seat", "child_seat", "booster", "welcome_sign", "waiting", "luggage", "pet"] as const;
const place = z.object({ label: z.string().trim().min(2).max(300), lon: z.number(), lat: z.number() });

export const bookingInput = z.object({
  submissionId: z.guid(),
  pickup: place,
  dropoff: place,
  pickupAt: z.string(),
  passengers: z.number().int().min(1).max(8),
  luggage: z.number().int().min(0).max(12),
  vehicleCategory: z.enum(["berline", "van", "premium", "electrique"]),
  options: z.partialRecord(z.enum(OPTION_KINDS), z.number().int().min(1).max(4)).default({}),
  client: z.union([z.object({ id: z.guid() }), z.object({ fullName: z.string().trim().min(2).max(120), phone: z.string().trim().optional() })]),
  passengerName: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
  /** confirm : le client a déjà dit oui ; quote : la course attend l'acceptation du devis en ligne. */
  mode: z.enum(["confirm", "quote"]).default("confirm"),
  /** Partenaire apporteur (facultatif) : la base vérifie qu'il est au chauffeur et actif, et fige sa commission. */
  partnerId: z.guid().optional(),
});

export type BookingInput = z.input<typeof bookingInput>;

export class BookingInputError extends Error {
  constructor(public readonly field: string) {
    super(`Champ invalide : ${field}`);
    this.name = "BookingInputError";
  }
}

async function findExisting(driverId: string, bookingId: string) {
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT b.id, b.reference, pv.total_cents
        FROM app.bookings b LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        WHERE b.id = ${bookingId} AND b.owner_driver_id = ${driverId}`,
  ]);
  const f = (rows as { id: string; reference: string; total_cents: string | number | null }[])[0];
  return f ? { bookingId: f.id, reference: f.reference, totalCents: Number(f.total_cents ?? 0) } : null;
}

const point = (p: { lon: number; lat: number }) => `SRID=4326;POINT(${p.lon} ${p.lat})`;

export async function createBooking(
  driverId: string,
  raw: unknown,
  now: Date = new Date(),
  route?: Route,
): Promise<{ bookingId: string; reference: string; totalCents: number }> {
  const parsed = bookingInput.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.path[0];
    throw new BookingInputError(first === "partnerId" ? "partner" : typeof first === "string" ? first : "form");
  }
  const input = parsed.data;
  const pickupAt = parisLocalToUtc(input.pickupAt);
  if (!pickupAt || pickupAt.getTime() < now.getTime()) throw new BookingInputError("pickupAt");

  const bookingId = input.submissionId;
  const found = await findExisting(driverId, bookingId);
  if (found) return found;

  // Client : existant (vérifié dans le fichier du chauffeur, sous RLS) ou nouveau.
  let clientId: string;
  let clientName: string;
  let clientPhone: string | null = null;
  let newClient = false;
  if ("id" in input.client) {
    const existingClientId = input.client.id;
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT id, full_name, phone FROM app.clients WHERE id = ${existingClientId}`]);
    const c = (rows as { id: string; full_name: string; phone: string | null }[])[0];
    if (!c) throw new BookingInputError("client");
    clientId = c.id;
    clientName = c.full_name;
    clientPhone = c.phone;
  } else {
    newClient = true;
    clientId = randomUUID();
    clientName = input.client.fullName;
    if (input.client.phone) {
      clientPhone = normalizePhone(input.client.phone);
      if (!clientPhone) throw new BookingInputError("clientPhone");
    }
  }

  const options = input.options as Partial<Record<OptionKind, number>>;
  let priced: Awaited<ReturnType<typeof priceRide>>;
  try {
    priced = await priceRide(driverId, { from: input.pickup, to: input.dropoff, pickupAt, options, route });
  } catch (e) {
    if (e instanceof OptionUnavailableError) throw new BookingInputError("options");
    throw e;
  }
  const { route: way, quote } = priced;
  const priceVersionId = randomUUID();
  const breakdown = JSON.stringify({
    lines: quote.lines,
    rideCents: quote.rideCents,
    optionsCents: quote.optionsCents,
    minimumApplied: quote.minimumApplied,
    routeSource: way.source,
  });
  const passengerName = input.passengerName || clientName;

  let results: unknown[];
  try {
    results = await withUser(driverId, (sql) => [
      ...(newClient
        ? [sql`INSERT INTO app.clients (id, owner_driver_id, full_name, phone) VALUES (${clientId}, ${driverId}, ${clientName}, ${clientPhone})`]
        : []),
      sql`INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, pickup_point, dropoff_address, dropoff_point,
            pickup_at, passengers, luggage, vehicle_category, driver_notes, partner_id)
          VALUES (${bookingId}, ${driverId}, ${clientId}, 'own', 'draft', ${input.pickup.label}, ${point(input.pickup)}::geography,
            ${input.dropoff.label}, ${point(input.dropoff)}::geography, ${pickupAt.toISOString()}, ${input.passengers}, ${input.luggage},
            ${input.vehicleCategory}, ${input.notes || null}, ${input.partnerId ?? null})`,
      sql`INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (${bookingId}, ${passengerName}, ${clientPhone})`,
      ...Object.entries(options).map(
        ([kind, qty]) => sql`INSERT INTO app.booking_options (booking_id, kind, quantity) VALUES (${bookingId}, ${kind}, ${qty})`,
      ),
      sql`INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown)
          VALUES (${priceVersionId}, ${bookingId}, ${quote.totalCents}, ${way.distanceM}, ${way.durationS}, ${breakdown}::jsonb)`,
      sql`UPDATE app.bookings SET price_version_id = ${priceVersionId} WHERE id = ${bookingId}`,
      input.mode === "quote"
        ? sql`SELECT reference FROM app.set_booking_status(${bookingId}, 'quoted'::app.booking_status)`
        : sql`SELECT reference FROM app.set_booking_status(${bookingId}, 'confirmed'::app.booking_status)`,
    ]);
  } catch (e) {
    const err = e as { code?: string; message?: string; constraint?: string };
    if (err.code === "42501" && /client/i.test(err.message ?? "")) throw new BookingInputError("client");
    if (err.code === "42501" && /partenaire/i.test(err.message ?? "")) throw new BookingInputError("partner");
    // Deux envois simultanés du même formulaire : le premier a créé la course.
    if (err.code === "23505" && err.constraint === "bookings_pkey") {
      const again = await findExisting(driverId, bookingId);
      if (again) return again;
    }
    throw e;
  }
  const last = results[results.length - 1] as { reference: string }[];
  return { bookingId, reference: last[0]!.reference, totalCents: quote.totalCents };
}
