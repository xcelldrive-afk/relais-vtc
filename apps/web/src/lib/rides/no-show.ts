import "server-only";
import { sqlOwner, withUser } from "@/lib/db";

export type NoShowTerms = {
  bp: number;
  /** Part du chauffeur connecté, ou null s'il n'en a pas. */
  mineCents: number | null;
  /** Montant dû par le client : visible du détenteur seulement. */
  dueCents: number | null;
};

const cents = (v: unknown) => (v === null || v === undefined ? null : Number(v));
// Fonction absente : migration 0086 pas encore appliquée. Aucune règle n'est alors annoncée.
const missing = (e: unknown) => (e as { code?: string }).code === "42883";

/** Client absent : ce qui est compté pour cette course ; null si rien n'est dû (ancienne course, plateforme, assistance). */
export async function getNoShowTerms(driverId: string, bookingId: string): Promise<NoShowTerms | null> {
  try {
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT bp, mine_cents, due_cents FROM app.no_show_terms(${bookingId})`]);
    const r = (rows as { bp: number; mine_cents: unknown; due_cents: unknown }[])[0];
    return r ? { bp: Number(r.bp), mineCents: cents(r.mine_cents), dueCents: cents(r.due_cents) } : null;
  } catch (e) {
    if (missing(e)) return null;
    throw e;
  }
}

export type NoShowFrom = { at: Date; waitMin: number; /** Arrivée annoncée si le client est en retard ; undefined sans la migration 0088. */ delayUntil?: Date | null };

/** À partir de quand « client absent » est possible. Sans la migration 0087 : l'heure du rendez-vous. */
export async function getNoShowFrom(driverId: string, bookingId: string, pickupAt: Date): Promise<NoShowFrom> {
  try {
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.no_show_from(${bookingId})`]);
    const r = (rows as { from_at: string | Date; wait_min: number; delay_until?: string | Date | null }[])[0];
    return r ? { at: new Date(r.from_at), waitMin: Number(r.wait_min), ...(r.delay_until !== undefined && { delayUntil: r.delay_until ? new Date(r.delay_until) : null }) } : { at: pickupAt, waitMin: 0 };
  } catch (e) {
    if (missing(e)) return { at: pickupAt, waitMin: 0 };
    throw e;
  }
}

/** Délai d'attente que le client lit avec son lien ; 0 si aucun n'est prévu. */
export async function getPublicNoShowWait(token: string): Promise<number> {
  try {
    const rows = (await sqlOwner()`SELECT app.public_no_show_wait(${token}) AS wait`) as { wait: number | null }[];
    return Number(rows[0]?.wait ?? 0);
  } catch (e) {
    if (missing(e)) return 0;
    throw e;
  }
}

/** Même règle pour le client, avec son lien de suivi ou de devis (format du jeton déjà contrôlé par la page). */
export async function getPublicNoShowBp(token: string): Promise<number | null> {
  try {
    const rows = (await sqlOwner()`SELECT app.public_no_show_bp(${token}) AS bp`) as { bp: number | null }[];
    const bp = cents(rows[0]?.bp);
    return bp === null || bp <= 0 ? null : bp;
  } catch (e) {
    if (missing(e)) return null;
    throw e;
  }
}
