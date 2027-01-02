/**
 * Suivi d'une course : le chauffeur qui roule la fait avancer, le détenteur la prend lui-même ou l'annule.
 * Les droits et l'ordre des étapes sont vérifiés par la base (app.set_booking_status) ; la clôture
 * (répartition et factures) se fait en base à « terminée ».
 */
import { withUser } from "@/lib/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RideStep = "en_route" | "arrived" | "on_board" | "completed" | "no_show";
const DRIVER_STEPS: readonly RideStep[] = ["en_route", "arrived", "on_board", "completed", "no_show"];

const NEXT: Record<string, RideStep[]> = {
  accepted: ["en_route"],
  en_route: ["arrived"],
  arrived: ["on_board", "no_show"],
  on_board: ["completed"],
};

/** Étapes suivantes possibles pour le chauffeur qui roule. */
export const nextSteps = (status: string): RideStep[] => NEXT[status] ?? [];

export type RideErrorReason = "not_allowed" | "not_found" | "share_open" | "payment_required" | "too_early" | "too_close" | "order_ride";

export class RideError extends Error {
  constructor(public readonly reason: RideErrorReason) {
    super(`Course : ${reason}`);
    this.name = "RideError";
  }
}

export function mapRideError(e: unknown): never {
  const code = (e as { code?: string }).code;
  if (code === "P0065") throw new RideError("payment_required");
  if (code === "P0086") throw new RideError("too_early");
  if (code === "P0117") throw new RideError("too_close");
  if (code === "P0118") throw new RideError("order_ride");
  if (code === "P0002") throw new RideError("not_found");
  if (code === "42501" || code === "P0001") throw new RideError("not_allowed");
  throw e;
}

export async function advanceRide(driverId: string, bookingId: string, to: string): Promise<void> {
  if (!UUID.test(bookingId)) throw new RideError("not_found");
  if (!(DRIVER_STEPS as readonly string[]).includes(to)) throw new RideError("not_allowed");
  try {
    await withUser(driverId, (sql) => [sql`SELECT 1 FROM app.set_booking_status(${bookingId}, ${to}::app.booking_status)`]);
  } catch (e) {
    mapRideError(e);
  }
}

/** Le détenteur fait la course lui-même (seulement s'il n'y a pas d'offre de partage en cours). */
export async function takeRideMyself(driverId: string, bookingId: string): Promise<void> {
  if (!UUID.test(bookingId)) throw new RideError("not_found");
  const [open] = await withUser(driverId, (sql) => [
    sql`SELECT count(*)::int AS open FROM app.shares WHERE booking_id = ${bookingId} AND status = 'offered'`,
  ]);
  if (Number((open as { open: number }[])[0]?.open ?? 0) > 0) throw new RideError("share_open");
  try {
    await withUser(driverId, (sql) => [sql`SELECT 1 FROM app.set_booking_status(${bookingId}, ${"accepted"}::app.booking_status)`]);
  } catch (e) {
    mapRideError(e);
  }
}

/** Demande d'un client (page publique) : le détenteur la confirme. */
export async function confirmRequest(driverId: string, bookingId: string): Promise<void> {
  if (!UUID.test(bookingId)) throw new RideError("not_found");
  try {
    await withUser(driverId, (sql) => [sql`SELECT 1 FROM app.set_booking_status(${bookingId}, ${"confirmed"}::app.booking_status)`]);
  } catch (e) {
    mapRideError(e);
  }
}

/** Le détenteur annule : l'offre de partage en cours est retirée dans la même transaction. */
export async function cancelRide(driverId: string, bookingId: string): Promise<void> {
  if (!UUID.test(bookingId)) throw new RideError("not_found");
  try {
    await withUser(driverId, (sql) => [
      sql`UPDATE app.shares SET status = 'cancelled' WHERE booking_id = ${bookingId} AND status = 'offered'`,
      sql`SELECT 1 FROM app.set_booking_status(${bookingId}, ${"cancelled"}::app.booking_status)`,
    ]);
  } catch (e) {
    mapRideError(e);
  }
}

export type RideDocument = {
  id: string;
  title: string;
  number: string;
  kind: string;
  amountCents: number | null;
  issuedAt: Date;
  /** Émis par le chauffeur connecté. */
  mine: boolean;
  testMode: boolean;
};

export type RideClosing = {
  documents: RideDocument[];
  /** Ce que le chauffeur connecté reçoit pour cette course (registre, mode test), ou null. */
  myEarningsCents: number | null;
  events: { status: string; at: Date }[];
};

const DOC_TITLES: Record<string, string> = { bon_commande: "Bon de commande", bon_reservation: "Bon de réservation", devis: "Devis", facture: "Facture" };

export async function getRideClosing(driverId: string, bookingId: string): Promise<RideClosing> {
  if (!UUID.test(bookingId)) return { documents: [], myEarningsCents: null, events: [] };
  const [docs, earned, events] = await withUser(driverId, (sql) => [
    sql`SELECT id, title, number, kind, amount_cents, issued_at, issuer_driver_id = ${driverId} AS mine, test_mode
        FROM app.documents WHERE booking_id = ${bookingId} ORDER BY issued_at, number`,
    sql`SELECT -sum(e.amount_cents) AS earned
        FROM app.ledger_entries e
        JOIN app.ledger_accounts a ON a.id = e.account_id
        JOIN app.ledger_transactions t ON t.id = e.transaction_id
        WHERE t.booking_id = ${bookingId} AND a.owner_id = ${driverId}`,
    sql`SELECT to_status, at FROM app.booking_status_events WHERE booking_id = ${bookingId} ORDER BY at, id`,
  ]);
  const e = (earned as { earned: string | number | null }[])[0]?.earned;
  return {
    documents: (docs as { id: string; title: string | null; number: string; kind: string; amount_cents: string | number | null; issued_at: string | Date; mine: boolean; test_mode: boolean }[]).map((d) => ({
      id: d.id,
      title: d.title ?? DOC_TITLES[d.kind] ?? d.kind,
      number: d.number,
      kind: d.kind,
      amountCents: d.amount_cents === null ? null : Number(d.amount_cents),
      issuedAt: new Date(d.issued_at),
      mine: d.mine === true,
      testMode: d.test_mode !== false,
    })),
    myEarningsCents: e === null || e === undefined ? null : Number(e),
    events: (events as { to_status: string; at: string | Date }[]).map((x) => ({ status: x.to_status, at: new Date(x.at) })),
  };
}
