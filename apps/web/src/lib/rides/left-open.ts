/** Courses oubliées à « Client à bord » (migration 0095) : durée prévue dépassée de plus d'une heure. */
import { sqlOwner, withUser } from "@/lib/db";

export type LeftOpen = { id: string; reference: string; boardedAt: Date; pickup: string; dropoff: string };

export async function listLeftOpen(driverId: string): Promise<LeftOpen[]> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_rides_left_open()`]);
  return (rows as { id: string; reference: string; boarded_at: string | Date; pickup_address: string; dropoff_address: string }[])
    .map((r) => ({ id: r.id, reference: r.reference, boardedAt: new Date(r.boarded_at), pickup: r.pickup_address, dropoff: r.dropoff_address }));
}

/** Un seul rappel par course, noté par la base. */
export async function remindLeftOpen(): Promise<number> {
  const [r] = (await sqlOwner()`SELECT app.remind_open_rides() AS n`) as { n: number }[];
  return Number(r?.n ?? 0);
}
