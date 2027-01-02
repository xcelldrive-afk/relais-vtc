/**
 * Course répétée chaque semaine (client régulier) : la première course est créée normalement, puis la même
 * course à la même heure de Paris pendant N semaines de plus (11 au plus). Chaque course a son prix figé
 * (recalculé avec la grille du jour), sa référence et son propre lien de suivi.
 * Identifiants dérivés de l'identifiant d'envoi : renvoyer le formulaire ne crée pas de doublon.
 */
import { createHash } from "node:crypto";
import { parisLocalToUtc } from "@relais/shared";
import { bookingInput, BookingInputError, createBooking } from "@/lib/bookings/create-booking";
import { createGroup, groupRides } from "@/lib/bookings/groups";
import { priceRide } from "@/lib/bookings/price";
import { addParisDays } from "@/lib/bookings/template";
import { withUser } from "@/lib/db";
import { returnLeg } from "@/lib/round-trip-legs";

export const MAX_REPEAT = 11;

export function seriesId(submissionId: string, week: number): string {
  const h = createHash("sha256").update(`${submissionId}:${week}`).digest("hex");
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export async function createSeries(driverId: string, raw: unknown): Promise<{ first: string; count: number; legs: 1 | 2; vehicles?: number }> {
  const { repeatWeeks = 0, returnAt, returnNotes, group, ...input } = (raw ?? {}) as Record<string, unknown> & { repeatWeeks?: unknown; returnAt?: unknown; returnNotes?: unknown; group?: unknown };
  if (typeof repeatWeeks !== "number" || !Number.isInteger(repeatWeeks) || repeatWeeks < 0 || repeatWeeks > MAX_REPEAT) {
    throw new BookingInputError("repeatWeeks");
  }
  // Groupe : tout est vérifié avant la première course, pour ne jamais enregistrer la moitié des véhicules.
  if (group !== undefined) {
    if (repeatWeeks !== 0) throw new BookingInputError("repeatWeeks");
    const rides = groupRides(input, group), back = returnAt === undefined ? null : await checkedReturn(driverId, { ...rides[0], returnAt }, returnNotes);
    const submissionId = String(input.submissionId);
    const first = await createGroup(driverId, seriesId(submissionId, GROUP - 1), rides, back && groupRides({ ...input, ...back, notes: returnNotes }, group), (leg, k) => (leg === 0 && k === 0 ? submissionId : seriesId(submissionId, GROUP + 20 * leg + k)));
    return { first, count: 1, legs: back ? 2 : 1, vehicles: rides.length };
  }
  const home = returnAt === undefined ? null : await checkedReturn(driverId, { ...input, returnAt }, returnNotes);
  const first = await createBooking(driverId, input);
  const legs = home ? 2 : 1;
  if (repeatWeeks === 0 && !home) return { first: first.bookingId, count: 1, legs };
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT client_id FROM app.bookings WHERE id = ${first.bookingId}`]);
  const clientId = (rows as { client_id: string }[])[0]!.client_id;
  const submissionId = String(input.submissionId);
  const pickupAt = String(input.pickupAt);
  for (let k = 0; k <= repeatWeeks; k++) {
    const out = k === 0 ? first : await createBooking(driverId, { ...input, submissionId: seriesId(submissionId, k), pickupAt: addParisDays(pickupAt, 7 * k), client: { id: clientId } });
    if (!home) continue;
    const back = await createBooking(driverId, { ...home, submissionId: seriesId(submissionId, RETURN + k), pickupAt: addParisDays(String(home.pickupAt), 7 * k), client: { id: clientId } });
    await withUser(driverId, (sql) => [sql`SELECT app.link_round_trip(${out.bookingId}::uuid, ${back.bookingId}::uuid)`]);
  }
  return { first: first.bookingId, count: repeatWeeks + 1, legs };
}

/** Numéros de semaine réservés aux retours, loin des allers : un renvoi du formulaire redonne les mêmes courses. */
const RETURN = 100;
/** De même pour les véhicules d’un groupe. */
const GROUP = 200;

/** Le retour est vérifié en entier avant d'enregistrer l'aller : sinon l'aller resterait seul. */
async function checkedReturn(driverId: string, input: Record<string, unknown>, notes: unknown): Promise<Record<string, unknown>> {
  const out = bookingInput.safeParse(input), back = { ...returnLeg(input as { pickup: unknown; dropoff: unknown; pickupAt: unknown; returnAt: string }), notes } as Record<string, unknown>;
  // Une erreur de l'aller garde son propre message, donné par createBooking.
  if (!out.success) return back;
  const home = bookingInput.safeParse(back), leaves = parisLocalToUtc(out.data.pickupAt), comes = home.success ? parisLocalToUtc(home.data.pickupAt) : null;
  if (!home.success) throw new BookingInputError(home.error.issues[0]?.path[0] === "notes" ? "notes" : "returnAt");
  if (!leaves || !comes) throw new BookingInputError(leaves ? "returnAt" : "pickupAt");
  const { route } = await priceRide(driverId, { from: out.data.pickup, to: out.data.dropoff, pickupAt: leaves, options: {} });
  if (comes.getTime() < leaves.getTime() + route.durationS * 1000) throw new BookingInputError("returnAt");
  return back;
}
