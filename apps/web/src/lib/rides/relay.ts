/** Passer à ses collègues une course déjà confirmée (migration 0117). Le client garde sa réservation et son prix. */
import { withUser } from "@/lib/db";
import { mapRideError } from "@/lib/rides/progress";

export type Relay = { instant: boolean; relayed: boolean; canRelay: boolean };

export async function getRelay(driverId: string, bookingId: string): Promise<Relay | null> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_relay(${bookingId})`]);
  const r = (rows as { instant: boolean; relayed: boolean; can_relay: boolean }[])[0];
  return r ? { instant: r.instant, relayed: r.relayed, canRelay: r.can_relay } : null;
}

export async function relayRide(driverId: string, bookingId: string): Promise<void> {
  try {
    await withUser(driverId, (sql) => [sql`SELECT app.relay_ride(${bookingId})`]);
  } catch (e) {
    mapRideError(e);
  }
}
