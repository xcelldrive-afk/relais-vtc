import "server-only";
import { withUser } from "@/lib/db";
import { agendaConflict, DEFAULT_RIDE_SECONDS, proposedSlot, TURNAROUND_SECONDS, type AgendaBlock, type AgendaConflict } from "./availability";

type AgendaOffer = { shareId: string; pickupAt: Date };
type Row = { starts_at: string | Date; ends_at: string | Date };
const MAX_OFFERS_CHECKED = 100;
const MAX_BLOCKS = 300;

/** Un contrôle indicatif : ne renvoie ni l'identité ni les coordonnées d'une autre course. */
export async function checkOfferAgenda(driverId: string, offers: readonly AgendaOffer[]): Promise<Map<string, AgendaConflict>> {
  const result = new Map<string, AgendaConflict>();
  const slots = offers.slice(0, MAX_OFFERS_CHECKED).flatMap(({ shareId, pickupAt }) => {
    result.set(shareId, "inconnu");
    const slot = proposedSlot(pickupAt, null);
    return slot ? [{ shareId, slot }] : [];
  });
  if (!slots.length) return result;
  const from = new Date(Math.min(...slots.map(({ slot }) => slot.start))).toISOString();
  const until = new Date(Math.max(...slots.map(({ slot }) => slot.end))).toISOString();
  try {
    const [absences, bookings] = await withUser(driverId, (sql) => [
      sql`SELECT starts_at, ends_at FROM app.unavailabilities
          WHERE driver_id = ${driverId} AND starts_at < ${until}::timestamptz AND ends_at > ${from}::timestamptz
          LIMIT ${MAX_BLOCKS + 1}`,
      sql`SELECT starts_at, ends_at FROM (
              SELECT b.pickup_at AS starts_at,
                     b.pickup_at + (COALESCE(pv.duration_s, ${DEFAULT_RIDE_SECONDS}::int) + ${TURNAROUND_SECONDS}::int) * interval '1 second' AS ends_at
              FROM app.bookings b
              LEFT JOIN app.price_versions pv ON b.price_version_id = pv.id
              WHERE COALESCE(b.assigned_driver_id, b.owner_driver_id) = ${driverId}
                AND b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board')
                AND b.pickup_at < ${until}::timestamptz
            ) busy WHERE ends_at > ${from}::timestamptz
            LIMIT ${MAX_BLOCKS + 1}`,
    ]);
    if (absences.length > MAX_BLOCKS || bookings.length > MAX_BLOCKS) return result;
    const blocks: AgendaBlock[] = ([["absence", absences], ["course", bookings]] as const).flatMap(([kind, rows]) =>
      (rows as Row[]).map(({ starts_at, ends_at }) => ({ kind, start: +new Date(starts_at), end: +new Date(ends_at) })),
    );
    for (const { shareId, slot } of slots) result.set(shareId, agendaConflict(slot, blocks));
  } catch {
    // Une lecture défaillante ne doit ni présumer un agenda libre ni rendre l'offre inaccessible.
  }
  return result;
}
