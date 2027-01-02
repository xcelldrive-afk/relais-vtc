import "server-only";
import { formatEuros, WAITING_SLICE_MIN } from "@relais/shared";
import { sqlOwner, withUser } from "@/lib/db";
import { RideError } from "@/lib/rides/progress";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RideWaiting = {
  sliceCents: number;
  /** Début du décompte : rendez-vous, arrivée annoncée ou arrivée du chauffeur, la plus tardive. */
  from: Date;
  /** Fin de l'attente gratuite. */
  freeUntil: Date;
  /** Minutes et montant : connus une fois le client à bord. */
  minutes: number | null;
  amountCents: number | null;
  /** Ce que la facturer ajoute à la part du chauffeur connecté. */
  mineCents: number | null;
  /** null : pas encore de choix ; 0 : offerte. */
  billedCents: number | null;
};
export type PublicWaiting = { freeMin: number; sliceCents: number; billedCents: number };

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
// Fonction absente : migration 0089 pas encore appliquée. L'attente n'est alors ni annoncée ni facturée.
const missing = (e: unknown) => (e as { code?: string }).code === "42883";

/** « 15 min gratuites, puis 10,00 € par tranche de 15 min » : le même texte partout. */
export const waitingRule = ({ freeMin, sliceCents }: { freeMin: number; sliceCents: number }) => `${freeMin} min gratuites, puis ${formatEuros(sliceCents)} par tranche de ${WAITING_SLICE_MIN} min entamée`;

export async function getRideWaiting(driverId: string, bookingId: string): Promise<RideWaiting | null> {
  try {
    const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.ride_waiting(${bookingId})`]);
    const r = (rows as Record<string, string | number | Date | null>[])[0];
    if (!r) return null;
    const from = new Date(r.from_at as string);
    return {
      sliceCents: Number(r.slice_cents), from, freeUntil: new Date(from.getTime() + Number(r.free_min) * 60_000),
      minutes: num(r.minutes), amountCents: num(r.amount_cents), mineCents: num(r.mine_cents), billedCents: num(r.billed_cents),
    };
  } catch (e) {
    if (missing(e)) return null;
    throw e;
  }
}

/** Le chauffeur choisit de facturer ou non ; la base vérifie ses droits et calcule le montant. */
export async function billWaiting(driverId: string, bookingId: string, bill: boolean): Promise<void> {
  if (!UUID.test(bookingId)) throw new RideError("not_found");
  try {
    await withUser(driverId, (sql) => [sql`SELECT app.bill_waiting(${bookingId}, ${bill})`]);
  } catch (e) {
    if (["42501", "P0001", "42883"].includes((e as { code?: string }).code ?? "")) throw new RideError("not_allowed");
    throw e;
  }
}

/** Règle et montant que le client lit avec son lien de suivi ou de devis (format du jeton déjà contrôlé par la page). */
export async function getPublicWaiting(token: string): Promise<PublicWaiting | null> {
  try {
    const rows = (await sqlOwner()`SELECT * FROM app.public_waiting(${token})`) as { free_min: number; slice_cents: number; billed_cents: number | null }[];
    return rows[0] ? { freeMin: Number(rows[0].free_min), sliceCents: Number(rows[0].slice_cents), billedCents: Number(rows[0].billed_cents ?? 0) } : null;
  } catch (e) {
    if (missing(e)) return null;
    throw e;
  }
}
