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
    const [absences, bookings, busy = []] = await withUser(driverId, (sql) => [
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
                AND (b.assigned_driver_id IS NOT NULL OR app.booking_network_requested(b.id) IS FALSE)
                AND b.pickup_at < ${until}::timestamptz
            ) busy WHERE ends_at > ${from}::timestamptz
            LIMIT ${MAX_BLOCKS + 1}`,
      sql`SELECT starts_at, ends_at FROM app.my_calendar_busy(${from}::timestamptz, ${until}::timestamptz)`,
    ]);
    if (absences.length > MAX_BLOCKS || bookings.length > MAX_BLOCKS) return result;
    const blocks: AgendaBlock[] = ([["absence", absences], ["course", bookings], ["prive", busy]] as const).flatMap(([kind, rows]) =>
      (rows as Row[]).map(({ starts_at, ends_at }) => ({ kind, start: +new Date(starts_at), end: +new Date(ends_at) })),
    );
    for (const { shareId, slot } of slots) result.set(shareId, agendaConflict(slot, blocks));
  } catch {
    // Une lecture défaillante ne doit ni présumer un agenda libre ni rendre l'offre inaccessible.
  }
  return result;
}

export type OfferFeedView = "all" | "targeted" | "clear";
export type OfferFeedSort = "priority" | "net" | "pickup" | "expiry";
export type OfferFeedQuery = { view: OfferFeedView; sort: OfferFeedSort };

export function offerFeedQuery(query: { vue?: unknown; tri?: unknown }): OfferFeedQuery {
  const view = query.vue === "targeted" || query.vue === "clear" ? query.vue : "all";
  const sort = query.tri === "net" || query.tri === "pickup" || query.tri === "expiry" ? query.tri : "priority";
  return { view, sort };
}

type FeedOffer = AgendaOffer & { netCents: number; targeted: boolean; expiresAt: Date };
export type OfferFeedItem<T> = { offer: T; conflict: AgendaConflict };
const agendaRank = (c: AgendaConflict) => c === null ? 0 : c === "inconnu" ? 1 : 2;

/** Classement de présentation seulement. Le créneau contrôlé reste indicatif et l'acceptation reste atomique côté serveur. */
export function offerFeed<T extends FeedOffer>(offers: readonly T[], agenda: ReadonlyMap<string, AgendaConflict>, now: Date, query: OfferFeedQuery) {
  const active = offers.filter(o => +o.expiresAt > +now && +o.pickupAt > +now)
    .map(offer => {
      const checked = agenda.get(offer.shareId);
      return { offer, conflict: checked === undefined ? "inconnu" as AgendaConflict : checked };
    });
  const counts = { all: active.length, targeted: active.filter(x => x.offer.targeted).length, clear: active.filter(x => x.conflict === null).length };
  const items = active.filter(x => query.view === "all" || (query.view === "targeted" ? x.offer.targeted : x.conflict === null));
  items.sort((a,b) => {
    const expiry = +a.offer.expiresAt - +b.offer.expiresAt;
    const pickup = +a.offer.pickupAt - +b.offer.pickupAt;
    const stable = expiry || pickup || a.offer.shareId.localeCompare(b.offer.shareId);
    if(query.sort === "net") return b.offer.netCents - a.offer.netCents || stable;
    if(query.sort === "pickup") return pickup || stable;
    if(query.sort === "expiry") return stable;
    return agendaRank(a.conflict) - agendaRank(b.conflict) || Number(b.offer.targeted) - Number(a.offer.targeted) || stable;
  });
  return {counts,items};
}
