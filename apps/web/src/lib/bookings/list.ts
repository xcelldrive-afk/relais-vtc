/**
 * Courses du chauffeur (détenues ou roulées), lues sous RLS.
 */
import type { OptionKind, QuoteLine } from "@relais/shared";
import { withUser } from "@/lib/db";

export type BookingSummary = {
  id: string;
  reference: string;
  pickupAt: Date;
  pickupAddress: string;
  dropoffAddress: string;
  status: string;
  totalCents: number;
  clientName: string | null;
};

export type BookingDetail = BookingSummary & {
  passengerName: string | null;
  passengerPhone: string | null;
  passengers: number;
  luggage: number;
  options: Partial<Record<OptionKind, number>>;
  lines: QuoteLine[];
  notes: string | null;
  vehicleLabel: string;
  source: string;
  /** Le chauffeur connecté détient la course (et son client). */
  isOwner: boolean;
};

type Row = {
  id: string;
  reference: string;
  pickup_at: string | Date;
  pickup_address: string;
  dropoff_address: string;
  status: string;
  total_cents: string | number | null;
  client_name: string | null;
};

const toSummary = (r: Row): BookingSummary => ({
  id: r.id,
  reference: r.reference,
  pickupAt: new Date(r.pickup_at),
  pickupAddress: r.pickup_address,
  dropoffAddress: r.dropoff_address,
  status: r.status,
  totalCents: Number(r.total_cents ?? 0),
  clientName: r.client_name,
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listUpcomingBookings(driverId: string, now: Date = new Date()): Promise<BookingSummary[]> {
  const since = new Date(now.getTime() - 6 * 3600_000).toISOString();
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, pv.total_cents, c.full_name AS client_name
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE (b.owner_driver_id = ${driverId} OR b.assigned_driver_id = ${driverId})
          AND b.pickup_at >= ${since} AND b.status <> 'cancelled'
        ORDER BY b.pickup_at
        LIMIT 100`,
  ]);
  return (rows as Row[]).map(toSummary);
}

export async function getBooking(driverId: string, id: string): Promise<BookingDetail | null> {
  if (!UUID.test(id)) return null;
  const [rows, passenger, options, vehicles] = await withUser(driverId, (sql) => [
    sql`SELECT b.id, b.reference, b.pickup_at, b.pickup_address, b.dropoff_address, b.status, b.passengers, b.luggage, b.driver_notes,
               b.source, b.owner_driver_id,
               pv.total_cents, pv.breakdown, c.full_name AS client_name
        FROM app.bookings b
        LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
        LEFT JOIN app.clients c ON c.id = b.client_id
        WHERE b.id = ${id}`,
    sql`SELECT full_name, phone FROM app.booking_passenger(${id})`,
    sql`SELECT kind, quantity FROM app.booking_options WHERE booking_id = ${id}`,
    sql`SELECT make, model FROM app.vehicles WHERE driver_id = ${driverId} AND is_active ORDER BY created_at LIMIT 1`,
  ]);
  const r = (rows as (Row & { passengers: number; luggage: number; driver_notes: string | null; source: string; owner_driver_id: string; breakdown: { lines?: QuoteLine[] } | null })[])[0];
  if (!r) return null;
  const p = (passenger as { full_name: string; phone: string | null }[])[0];
  const v = (vehicles as { make: string; model: string }[])[0];
  const opts: Partial<Record<OptionKind, number>> = {};
  for (const o of options as { kind: OptionKind; quantity: number }[]) opts[o.kind] = Number(o.quantity);
  return {
    ...toSummary(r),
    passengerName: p?.full_name ?? null,
    passengerPhone: p?.phone ?? null,
    passengers: Number(r.passengers),
    luggage: Number(r.luggage),
    options: opts,
    lines: r.breakdown?.lines ?? [],
    notes: r.driver_notes,
    vehicleLabel: v ? `${v.make} ${v.model}` : "votre chauffeur",
    source: r.source,
    isOwner: r.owner_driver_id === driverId,
  };
}
