import "server-only";
import { withUser } from "@/lib/db";

export function normalizeBookingReference(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 32) return null;
  const normalized = value.trim().toUpperCase();
  return /^RV-[0-9]{4}-[0-9]{6}$/.test(normalized) ? normalized : null;
}

/** Recherche indépendante des onglets, limitée aux courses détenues ou roulées. */
export async function findDriverBookingByReference(driverId: string, value: unknown): Promise<string | null> {
  const ref = normalizeBookingReference(value);
  if (!ref) return null;
  const [rows] = await withUser(driverId, sql => [
    sql`SELECT id FROM app.bookings WHERE reference = ${ref}
      AND (owner_driver_id = ${driverId} OR assigned_driver_id = ${driverId}) LIMIT 1`,
  ]);
  return (rows as {id: string}[])[0]?.id ?? null;
}

type Row = { reference: string; pickup_at: string; status: string; owner: string; carrier: string | null };
export async function findAdminWebBookingByReference(adminId: string, value: unknown) {
  const ref = normalizeBookingReference(value);
  if (!ref) return null;
  const [rows] = await withUser(adminId, sql => [
    sql`SELECT app.admin_public_reservation_by_reference(${ref}::text) AS data`,
  ]);
  const row = (rows as {data: Row | null}[])[0];
  if (!row) throw new Error("Recherche de réservation indisponible");
  if (row.data === null) return null;
  const {reference, pickup_at, status, owner, carrier} = row.data;
  return { reference, pickupAt: new Date(pickup_at), status, owner, carrier };
}
