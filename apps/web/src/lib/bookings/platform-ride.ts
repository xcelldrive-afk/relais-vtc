/**
 * Course reçue d'un compte de plateforme du chauffeur (Booking.com Taxi, Transferz, Welcome Pickups…).
 * Le montant est celui que la plateforme verse au chauffeur, repris tel quel : jamais recalculé avec sa grille.
 * Pas de client dans son fichier (le passager est celui de la plateforme) ; la course est confirmée tout de suite.
 * La base refuse une même référence deux fois pour la même plateforme et le même chauffeur.
 */
import { normalizePhone, parisLocalToUtc, RIDE_PLATFORMS } from "@relais/shared";
import { z } from "zod";
import { withUser } from "@/lib/db";
import { computeRoute, type Route } from "@/lib/route";

const place = z.object({ label: z.string().trim().min(2).max(300), lon: z.number(), lat: z.number() });
const PLATFORM_IDS = RIDE_PLATFORMS.map((p) => p.id) as [string, ...string[]];

export const platformRideInput = z.object({
  submissionId: z.guid(),
  platform: z.enum(PLATFORM_IDS),
  platformRef: z.string().trim().min(1).max(60),
  pickup: place,
  dropoff: place,
  pickupAt: z.string(),
  passengers: z.number().int().min(1).max(8),
  luggage: z.number().int().min(0).max(12),
  vehicleCategory: z.enum(["berline", "van", "premium", "electrique"]),
  passengerName: z.string().trim().min(2).max(120),
  passengerPhone: z.string().trim().max(30).optional(),
  /** Montant versé par la plateforme, en centimes (1 € à 10 000 €). */
  amountCents: z.number().int().min(100).max(1_000_000),
  notes: z.string().trim().max(500).optional(),
});

export type PlatformRideInput = z.input<typeof platformRideInput>;

export class PlatformRideError extends Error {
  constructor(
    public readonly field: string,
    public readonly existingId?: string,
  ) {
    super(`Course de plateforme refusée : ${field}`);
    this.name = "PlatformRideError";
  }
}

const point = (p: { lon: number; lat: number }) => `SRID=4326;POINT(${p.lon} ${p.lat})`;

async function findExisting(driverId: string, bookingId: string) {
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT b.id, b.reference, pv.total_cents
        FROM app.bookings b LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        WHERE b.id = ${bookingId} AND b.owner_driver_id = ${driverId}`,
  ]);
  const f = (rows as { id: string; reference: string; total_cents: string | number | null }[])[0];
  return f ? { bookingId: f.id, reference: f.reference, totalCents: Number(f.total_cents ?? 0) } : null;
}

export async function createPlatformRide(
  driverId: string,
  raw: unknown,
  now: Date = new Date(),
): Promise<{ bookingId: string; reference: string; totalCents: number }> {
  const parsed = platformRideInput.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.path[0];
    throw new PlatformRideError(typeof first === "string" ? first : "form");
  }
  const input = parsed.data;
  const pickupAt = parisLocalToUtc(input.pickupAt);
  if (!pickupAt || pickupAt.getTime() < now.getTime()) throw new PlatformRideError("pickupAt");
  let phone: string | null = null;
  if (input.passengerPhone) {
    phone = normalizePhone(input.passengerPhone);
    if (!phone) throw new PlatformRideError("passengerPhone");
  }

  const bookingId = input.submissionId;
  const found = await findExisting(driverId, bookingId);
  if (found) return found;

  // Distance et durée servent à l'agenda (enchaînements serrés) ; une panne ne bloque pas l'enregistrement.
  let route: Route | null = null;
  try {
    route = await computeRoute(input.pickup, input.dropoff, undefined, pickupAt);
  } catch {
    route = null;
  }
  const priceVersionId = crypto.randomUUID();
  const breakdown = JSON.stringify({
    source: "platform",
    platform: input.platform,
    platformRef: input.platformRef,
    routeSource: route?.source ?? null,
  });

  let results: unknown[];
  try {
    results = await withUser(driverId, (sql) => [
      sql`INSERT INTO app.bookings (id, owner_driver_id, source, platform, platform_ref, status, pickup_address, pickup_point,
            dropoff_address, dropoff_point, pickup_at, passengers, luggage, vehicle_category, driver_notes)
          VALUES (${bookingId}, ${driverId}, 'platform', ${input.platform}, ${input.platformRef}, 'draft', ${input.pickup.label},
            ${point(input.pickup)}::geography, ${input.dropoff.label}, ${point(input.dropoff)}::geography, ${pickupAt.toISOString()},
            ${input.passengers}, ${input.luggage}, ${input.vehicleCategory}, ${input.notes || null})`,
      sql`INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (${bookingId}, ${input.passengerName}, ${phone})`,
      sql`INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown)
          VALUES (${priceVersionId}, ${bookingId}, ${input.amountCents}, ${route?.distanceM ?? null}, ${route?.durationS ?? null},
            ${breakdown}::jsonb)`,
      sql`UPDATE app.bookings SET price_version_id = ${priceVersionId} WHERE id = ${bookingId}`,
      sql`SELECT reference FROM app.set_booking_status(${bookingId}, 'confirmed'::app.booking_status)`,
    ]);
  } catch (e) {
    const err = e as { code?: string; constraint?: string };
    if (err.code === "23505" && err.constraint === "bookings_platform_ref_once") {
      const [rows] = await withUser(driverId, (sql) => [
        sql`SELECT id FROM app.bookings
            WHERE owner_driver_id = ${driverId} AND platform = ${input.platform} AND lower(platform_ref) = lower(${input.platformRef})`,
      ]);
      throw new PlatformRideError("duplicate", (rows as { id: string }[])[0]?.id);
    }
    if (err.code === "23505" && err.constraint === "bookings_pkey") {
      const again = await findExisting(driverId, bookingId);
      if (again) return again;
    }
    throw e;
  }
  const last = results[results.length - 1] as { reference: string }[];
  return { bookingId, reference: last[0]!.reference, totalCents: input.amountCents };
}
