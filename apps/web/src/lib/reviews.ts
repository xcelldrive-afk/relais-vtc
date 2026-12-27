/**
 * Avis vérifiés (migration 0024). Le chauffeur lit les avis des courses qu'il a roulées et choisit de les publier
 * sur sa page ; il ne peut ni les modifier ni les supprimer. Publics : tous les avis non masqués, du plus récent au plus ancien.
 */
import { withUser, sqlOwner } from "@/lib/db";

export type Summary = { average: number; count: number } | null;
export type MyReview = { id: string; rating: number; comment: string | null; name: string | null; createdAt: Date; reference: string; hidden: string | null };
export type PublicReview = { rating: number; comment: string | null; name: string | null; createdAt: Date };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function summarize(list: { rating: number }[]): Summary {
  if (list.length === 0) return null;
  const avg = list.reduce((s, r) => s + r.rating, 0) / list.length;
  return { average: Math.round(avg * 10) / 10, count: list.length };
}

export async function listMyReviews(driverId: string): Promise<{ reviews: MyReview[]; summary: Summary; show: boolean }> {
  const [rows, me] = await withUser(driverId, (sql) => [
    sql`SELECT r.id, r.rating, r.comment, r.display_name, r.created_at, b.reference, r.hidden_at, r.hidden_reason
        FROM app.reviews r JOIN app.bookings b ON b.id = r.booking_id
        WHERE r.driver_id = ${driverId} ORDER BY r.created_at DESC LIMIT 200`,
    sql`SELECT show_reviews FROM app.drivers WHERE id = ${driverId}`,
  ]);
  type R = { id: string; rating: number; comment: string | null; display_name: string | null; created_at: string | Date; reference: string; hidden_at: string | null; hidden_reason: string | null };
  const reviews = (rows as R[]).map((r) => ({
    id: r.id, rating: Number(r.rating), comment: r.comment, name: r.display_name, createdAt: new Date(r.created_at), reference: r.reference,
    hidden: r.hidden_at ? (r.hidden_reason ?? "Masqué") : null,
  }));
  return { reviews, summary: summarize(reviews.filter((r) => !r.hidden)), show: (me as { show_reviews: boolean }[])[0]?.show_reviews === true };
}

export async function setShowReviews(driverId: string, show: boolean): Promise<void> {
  await withUser(driverId, (sql) => [sql`UPDATE app.drivers SET show_reviews = ${show} WHERE id = ${driverId}`]);
}

export async function getPublicReviews(slug: string): Promise<{ reviews: PublicReview[]; summary: Summary }> {
  if (!SLUG.test(slug)) return { reviews: [], summary: null };
  const rows = (await sqlOwner()`SELECT * FROM app.public_driver_reviews(${slug})`) as { rating: number; comment: string | null; display_name: string | null; created_at: string | Date }[];
  const reviews = rows.map((r) => ({ rating: Number(r.rating), comment: r.comment, name: r.display_name, createdAt: new Date(r.created_at) }));
  return { reviews, summary: summarize(reviews) };
}

/** Lien de demande d'avis dans le message de fin de course : fiche Google d'abord, sinon avis vérifié ; rien pour une course de plateforme. */
export function reviewLink(input: { gbpUrl: string | null; trackingUrl: string | null; fromPlatform: boolean }): string | null {
  if (input.fromPlatform) return null;
  return input.gbpUrl ?? input.trackingUrl ?? null;
}
