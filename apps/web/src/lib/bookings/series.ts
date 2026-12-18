/**
 * Course répétée chaque semaine (client régulier) : la première course est créée normalement, puis la même
 * course à la même heure de Paris pendant N semaines de plus (11 au plus). Chaque course a son prix figé
 * (recalculé avec la grille du jour), sa référence et son propre lien de suivi.
 * Identifiants dérivés de l'identifiant d'envoi : renvoyer le formulaire ne crée pas de doublon.
 */
import { createHash } from "node:crypto";
import { BookingInputError, createBooking } from "@/lib/bookings/create-booking";
import { addParisDays } from "@/lib/bookings/template";
import { withUser } from "@/lib/db";

export const MAX_REPEAT = 11;

export function seriesId(submissionId: string, week: number): string {
  const h = createHash("sha256").update(`${submissionId}:${week}`).digest("hex");
  const variant = ((parseInt(h[16]!, 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export async function createSeries(driverId: string, raw: unknown): Promise<{ first: string; count: number }> {
  const { repeatWeeks = 0, ...input } = (raw ?? {}) as Record<string, unknown> & { repeatWeeks?: unknown };
  if (typeof repeatWeeks !== "number" || !Number.isInteger(repeatWeeks) || repeatWeeks < 0 || repeatWeeks > MAX_REPEAT) {
    throw new BookingInputError("repeatWeeks");
  }
  const first = await createBooking(driverId, input);
  if (repeatWeeks === 0) return { first: first.bookingId, count: 1 };
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT client_id FROM app.bookings WHERE id = ${first.bookingId}`]);
  const clientId = (rows as { client_id: string }[])[0]!.client_id;
  const submissionId = String(input.submissionId);
  const pickupAt = String(input.pickupAt);
  for (let k = 1; k <= repeatWeeks; k++) {
    await createBooking(driverId, { ...input, submissionId: seriesId(submissionId, k), pickupAt: addParisDays(pickupAt, 7 * k), client: { id: clientId } });
  }
  return { first: first.bookingId, count: repeatWeeks + 1 };
}
