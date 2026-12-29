/** L'autre trajet d'un aller-retour, pour son détenteur (migration 0123). */
import { withUser } from "@/lib/db";

export type MyOtherLeg = { id: string; isReturn: boolean; pickupAt: Date; status: string; totalCents: number };
/** `null` : trajet simple. Une panne, ou une base sans 0123, ne bloque jamais la fiche. */
export async function getMyOtherLeg(driverId: string, bookingId: string): Promise<MyOtherLeg | null> {
  try {
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_other_leg(${bookingId}::uuid)`]);
    const r = (rows as { id: string; is_return: boolean; pickup_at: string | Date; status: string; total_cents: string | number | null }[])[0];
    return r ? { id: r.id, isReturn: r.is_return, pickupAt: new Date(r.pickup_at), status: r.status, totalCents: Number(r.total_cents ?? 0) } : null;
  } catch { return null; }
}
