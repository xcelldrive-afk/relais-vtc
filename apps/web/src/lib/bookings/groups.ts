/**
 * Groupe : une demande, plusieurs véhicules à la même heure (migration 0124). Chaque véhicule est une course entière,
 * avec son prix figé, son partage, ses bons et sa facture. Renvoyer le formulaire redonne les mêmes courses.
 */
import { withUser } from "@/lib/db";
import { bookingInput, BookingInputError, createBooking } from "@/lib/bookings/create-booking";
import { computeRoute, type Point, type Route } from "@/lib/route";
import { groupError, spread, type GroupInput } from "@/lib/bookings/group-split";

const label = (people: number, k: number, n: number, notes: unknown) =>
  [`Groupe de ${people} personnes, véhicule ${k + 1} sur ${n}.`, typeof notes === "string" ? notes.trim() : ""].filter(Boolean).join(" ");

/** Une course par véhicule. Les options ne sont comptées qu'une fois, dans le premier. */
export function groupRides(input: Record<string, unknown>, raw: unknown): Record<string, unknown>[] {
  const g = (raw ?? {}) as GroupInput, bad = groupError(g, String(input.vehicleCategory));
  if (bad) throw new BookingInputError(`group.${bad}`);
  const people = spread(g.people, g.vehicles), bags = spread(g.luggage, g.vehicles);
  return people.map((passengers, k) => ({ ...input, passengers, luggage: bags[k], options: k === 0 ? input.options : {}, notes: label(g.people, k, g.vehicles, input.notes) }));
}

export async function createGroup(driverId: string, groupId: string, rides: Record<string, unknown>[], home: Record<string, unknown>[] | null, idFor: (leg: 0 | 1, k: number) => string): Promise<string> {
  // Un seul calcul d'itinéraire par sens : tous les véhicules ont le même prix.
  const way = (r: Record<string, unknown>) => computeRoute(r.pickup as Point, r.dropoff as Point);
  const create = (leg: 0 | 1, k: number, ride: Record<string, unknown>, route: Route) => createBooking(driverId, { ...ride, submissionId: idFor(leg, k) }, undefined, route);
  // Tous les véhicules sont relus avant le premier enregistrement : jamais la moitié d'un groupe.
  for (const r of [...rides, ...(home ?? [])]) {
    const checked = bookingInput.safeParse({ ...r, submissionId: groupId }), field = checked.error?.issues[0]?.path[0];
    if (!checked.success) throw new BookingInputError(field === "partnerId" ? "partner" : typeof field === "string" ? field : "form");
  }
  const there = await way(rides[0]!), first = await create(0, 0, rides[0]!, there);
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT client_id FROM app.bookings WHERE id = ${first.bookingId}`]);
  const client = { id: (rows as { client_id: string }[])[0]!.client_id };
  const make = async (leg: 0 | 1, list: Record<string, unknown>[], route: Route, done: string[]) => {
    for (let k = done.length; k < list.length; k++) done.push((await create(leg, k, { ...list[k], client }, route)).bookingId);
    return done;
  };
  const out = await make(0, rides, there, [first.bookingId]), back = home ? await make(1, home, await way(home[0]!), []) : null;
  await withUser(driverId, (sql) => [sql`SELECT app.link_ride_group(${groupId}::uuid, ${out}::uuid[], ${back}::uuid[])`]);
  return first.bookingId;
}

export type GroupRide = { id: string; isReturn: boolean; position: number; vehicles: number; people: number; pickupAt: Date; status: string; passengers: number; totalCents: number | null; taker: string | null; offered: boolean };
/** Vide : course simple. Une panne, ou une base sans 0124, ne bloque jamais la fiche. */
export async function getMyGroup(driverId: string, bookingId: string): Promise<GroupRide[]> {
  try {
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.my_ride_group(${bookingId}::uuid)`]);
    return (rows as { id: string; is_return: boolean; position: number; vehicles: number; people: number; pickup_at: string | Date; status: string; passengers: number; total_cents: string | number | null; taker: string | null; offered: boolean }[]).map((r) => ({
      id: r.id, isReturn: r.is_return, position: Number(r.position), vehicles: Number(r.vehicles), people: Number(r.people), pickupAt: new Date(r.pickup_at), status: r.status,
      passengers: Number(r.passengers), totalCents: r.total_cents === null ? null : Number(r.total_cents), taker: r.taker, offered: r.offered,
    }));
  } catch { return []; }
}

/** Les courses que « Proposer les autres véhicules » enverrait : confirmées, sans preneur ni offre, à plus d'une heure du départ. */
export const shareable = (rides: GroupRide[], bookingId: string, now = Date.now()): GroupRide[] => {
  const mine = rides.find((r) => r.id === bookingId);
  return rides.filter((r) => r.position !== mine?.position && r.status === "confirmed" && !r.offered && !r.taker && r.pickupAt.getTime() > now + 3600_000);
};

export async function shareGroup(driverId: string, bookingId: string, commissionBp: number): Promise<number> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT cardinality(app.share_ride_group(${bookingId}::uuid, ${commissionBp}::int)) AS n`]);
  return Number((rows as { n: number }[])[0]?.n ?? 0);
}
