/**
 * Lien d'abonnement à l'agenda : création, révocation et état (chauffeur, sous RLS),
 * lecture des courses d'un jeton (serveur, rôle propriétaire). Seule l'empreinte du jeton est en base.
 */
import { sqlOwner, withUser } from "@/lib/db";
import type { FeedRide } from "./ics";

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

type Row = {
  feed: boolean; id: string | null; reference: string; pickup_at: string | Date; duration_s: number | null; pickup_address: string;
  dropoff_address: string; status: string; client_name: string | null; driven_by_me: boolean;
};

/** Courses d'un lien ; null si le jeton est mal formé, inconnu ou révoqué. */
export async function getFeedRides(token: string): Promise<FeedRide[] | null> {
  if (!TOKEN.test(token)) return null;
  const sql = sqlOwner();
  const rows = (await sql`
    SELECT f.feed, r.*
    FROM (SELECT EXISTS (SELECT 1 FROM app.calendar_feeds WHERE token_hash = public.digest(${token}, 'sha256')) AS feed) f
    LEFT JOIN LATERAL app.calendar_feed_rides(${token}) r ON f.feed`) as Row[];
  if (!rows[0]?.feed) return null;
  return rows
    .filter((r) => r.id !== null)
    .map((r) => ({
      id: r.id!, reference: r.reference, pickupAt: new Date(r.pickup_at), durationS: r.duration_s === null ? null : Number(r.duration_s),
      pickupAddress: r.pickup_address, dropoffAddress: r.dropoff_address, status: r.status, clientName: r.client_name, drivenByMe: r.driven_by_me,
    }));
}

/** Nouveau lien (l'ancien cesse de marcher) ; le jeton n'est montré qu'une fois. */
export async function createFeed(driverId: string): Promise<string> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT app.create_calendar_feed() AS token`]);
  return (rows as { token: string }[])[0]!.token;
}

export async function revokeFeed(driverId: string): Promise<void> {
  await withUser(driverId, (sql) => [sql`SELECT app.revoke_calendar_feed()`]);
}

export async function getFeedState(driverId: string): Promise<{ createdAt: Date; lastReadAt: Date | null } | null> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT created_at, last_read_at FROM app.calendar_feed_state()`]);
  const r = (rows as { created_at: string | Date; last_read_at: string | Date | null }[])[0];
  return r ? { createdAt: new Date(r.created_at), lastReadAt: r.last_read_at ? new Date(r.last_read_at) : null } : null;
}
