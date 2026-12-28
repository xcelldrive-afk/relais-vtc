import "server-only";
import type { OptionKind } from "@relais/shared";
import { withUser } from "@/lib/db";
import { mapRideError } from "@/lib/rides/progress";

export type OrderToTake = { id: string; reference: string; pickupAt: Date; pickup: string; dropoff: string; passengers: number; luggage: number; vehicle: string; options: Partial<Record<OptionKind, number>>; totalCents: number; distanceM: number; durationS: number; km: number | null; free: boolean };
type Row = { order_id: string; reference: string; pickup_at: string | Date; pickup_address: string; dropoff_address: string; passengers: number; luggage: number; vehicle_category: string; options: OrderToTake["options"] | null; total_cents: string | number; distance_m: number; duration_s: number; km: number | null; free: boolean };
const missing = (e: unknown) => ["42883", "42703"].includes((e as { code?: string }).code ?? "");

/** Courses XCELL proposées à ce chauffeur, sans nom ni téléphone du client. Liste vide si la migration 0118 manque. */
export async function listOrdersToTake(driverId: string): Promise<OrderToTake[]> {
  try {
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_order_offers()`]);
    return (rows as Row[]).map((r) => ({ id: r.order_id, reference: r.reference, pickupAt: new Date(r.pickup_at), pickup: r.pickup_address, dropoff: r.dropoff_address, passengers: Number(r.passengers), luggage: Number(r.luggage), vehicle: r.vehicle_category,
      options: r.options ?? {}, totalCents: Number(r.total_cents), distanceM: Number(r.distance_m), durationS: Number(r.duration_s), km: r.km === null ? null : Number(r.km), free: r.free }));
  } catch (e) { if (missing(e)) return []; throw e; }
}

export type TakeResult = { bookingId: string } | { refused: "taken" | "busy" | "not_verified" };
export async function takeOrder(driverId: string, orderId: string, force: boolean): Promise<TakeResult> {
  try {
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT app.accept_order(${orderId}::uuid, ${force}::boolean) AS id`]);
    return { bookingId: (rows as { id: string }[])[0]!.id };
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0118") return { refused: "taken" };
    if (code === "P0119") return { refused: "busy" };
    if (code === "42501") return { refused: "not_verified" };
    throw e;
  }
}
export async function declineOrder(driverId: string, orderId: string): Promise<void> { await withUser(driverId, (sql) => [sql`SELECT app.decline_order(${orderId}::uuid)`]); }

/** Cette course vient-elle de XCELL ? null : non, ou migration absente. */
export async function getOrderOfRide(driverId: string, bookingId: string): Promise<{ canRelease: boolean } | null> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_order(${bookingId}::uuid)`]);
  const r = (rows as { can_release: boolean }[])[0];
  return r ? { canRelease: r.can_release } : null;
}
export async function releaseOrder(driverId: string, bookingId: string): Promise<void> {
  try { await withUser(driverId, (sql) => [sql`SELECT app.release_order(${bookingId}::uuid)`]); } catch (e) { mapRideError(e); }
}

export async function getXcellRides(driverId: string): Promise<boolean | null> {
  try { const [rows] = await withUser(driverId, (sql) => [sql`SELECT xcell_rides FROM app.drivers WHERE id = ${driverId}`]); return (rows as { xcell_rides: boolean }[])[0]?.xcell_rides ?? null; } catch (e) { if (missing(e)) return null; throw e; }
}
export async function saveXcellRides(driverId: string, on: boolean): Promise<void> { await withUser(driverId, (sql) => [sql`UPDATE app.drivers SET xcell_rides = ${on} WHERE id = ${driverId}`]); }
