/**
 * Changer l'heure d'une course (vol retardé…). La base contrôle : détenteur seulement, avant le départ,
 * pas pendant une proposition ouverte ; elle prévient le collègue qui roule et journalise (migration 0019).
 * Le prix ne change pas.
 */
import { parisLocalToUtc } from "@relais/shared";
import { withUser } from "@/lib/db";

export class RescheduleError extends Error {
  constructor(public readonly reason: "time" | "not_found" | "offer" | "started") {
    super(`Changement d'heure : ${reason}`);
    this.name = "RescheduleError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function rescheduleBooking(driverId: string, bookingId: string, local: string, now: Date = new Date()): Promise<void> {
  const at = parisLocalToUtc(local.trim());
  if (!at || Number.isNaN(at.getTime()) || at.getTime() <= now.getTime()) throw new RescheduleError("time");
  if (!UUID.test(bookingId)) throw new RescheduleError("not_found");
  let rows: unknown[];
  try {
    [rows] = (await withUser(driverId, (sql) => [
      sql`UPDATE app.bookings SET pickup_at = ${at.toISOString()} WHERE id = ${bookingId} AND owner_driver_id = app.current_user_id() RETURNING id`,
    ])) as [unknown[]];
  } catch (e) {
    const err = e as { code?: string; message?: string };
    if (err.code === "22023") throw new RescheduleError("time");
    if (err.code === "P0001") throw new RescheduleError(/Proposition/.test(err.message ?? "") ? "offer" : "started");
    throw e;
  }
  if (rows.length === 0) throw new RescheduleError("not_found");
}
