/** Règlement des courses par les clients (migration 0105) : pense-bête du chauffeur, sans écriture au registre ni encaissement. */
import { formatEuros, toParisLocal } from "@relais/shared";
import { withUser } from "@/lib/db";
import { isPaymentMethod, type PaymentMethod } from "./payment-methods";

export type RidePayment = { leftCents: number; noted: boolean; method: PaymentMethod | null; paidOn: string | null };
export type RidePaymentRow = RidePayment & { id: string; reference: string; pickupAt: Date; clientName: string | null; phone: string | null; email: string | null; token: string | null };
export type RidePayments = { due: RidePaymentRow[]; toNote: RidePaymentRow[]; paid: RidePaymentRow[] };

export class RidePaymentError extends Error {
  constructor(public readonly reason: "invalid" | "not_found") {
    super(`Règlement : ${reason}`);
    this.name = "RidePaymentError";
  }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, DAY = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

type Row = { left_cents: string | number; noted: boolean; method: string | null; paid_on: string | null };
const base = (r: Row): RidePayment => ({ leftCents: Number(r.left_cents), noted: r.noted === true, method: isPaymentMethod(r.method) ? r.method : null, paidOn: r.paid_on });

/** null : la question ne se pose pas (course non finie, plateforme, assistance, ou course d'un collègue). */
export async function getRidePayment(driverId: string, bookingId: string): Promise<RidePayment | null> {
  if (!UUID.test(bookingId)) return null;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT left_cents, noted, method, paid_on::text AS paid_on FROM app.my_ride_payment(${bookingId}::uuid)`]);
  const r = (rows as Row[])[0];
  return r ? base(r) : null;
}

export async function listRidePayments(driverId: string): Promise<RidePayments> {
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT booking_id, reference, pickup_at, client_name, client_phone, client_email, tracking_token, left_cents, noted, method, paid_on::text AS paid_on FROM app.my_ride_payments()`]);
  const all = (rows as (Row & { booking_id: string; reference: string; pickup_at: string; client_name: string | null; client_phone: string | null; client_email: string | null; tracking_token: string | null })[])
    .map((r) => ({ ...base(r), id: r.booking_id, reference: r.reference, pickupAt: new Date(r.pickup_at), clientName: r.client_name, phone: r.client_phone, email: r.client_email, token: r.tracking_token }));
  return { due: all.filter((r) => r.noted && !r.paidOn), toNote: all.filter((r) => !r.noted), paid: all.filter((r) => r.paidOn).reverse() };
}

/** `method` vide : le client n'a pas encore réglé. */
export async function setRidePayment(driverId: string, bookingId: string, method: string, on: string, now: Date = new Date()): Promise<void> {
  if (!UUID.test(bookingId)) throw new RidePaymentError("not_found");
  const day = on || toParisLocal(now).slice(0, 10);
  if (method && (!isPaymentMethod(method) || !DAY.test(day))) throw new RidePaymentError("invalid");
  try {
    await withUser(driverId, (sql) => [sql`SELECT app.set_ride_payment(${bookingId}::uuid, ${method || null}, ${method ? day : null}::date)`]);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P0002") throw new RidePaymentError("not_found");
    if (code === "22023" || code === "22008") throw new RidePaymentError("invalid");
    throw e;
  }
}

export const sumLeft = (rows: readonly RidePaymentRow[]) => rows.reduce((s, r) => s + r.leftCents, 0);
export function byMethod(rows: readonly RidePaymentRow[]): { method: PaymentMethod; cents: number; rides: number }[] {
  const m = new Map<PaymentMethod, { cents: number; rides: number }>();
  for (const r of rows) if (r.method) { const x = m.get(r.method) ?? { cents: 0, rides: 0 }; m.set(r.method, { cents: x.cents + r.leftCents, rides: x.rides + 1 }); }
  return [...m].map(([method, v]) => ({ method, ...v })).sort((a, b) => b.cents - a.cents);
}

/** Relance courtoise ; le chauffeur la relit et l'envoie lui-même. */
export function reminderText(r: Pick<RidePaymentRow, "pickupAt" | "leftCents" | "reference">, invoiceUrl: string | null): string {
  const day = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long" }).format(r.pickupAt);
  return `Bonjour, sauf erreur de ma part, le règlement de votre course du ${day} (${formatEuros(r.leftCents)}, dossier ${r.reference}) est encore en attente.${invoiceUrl ? ` Votre facture : ${invoiceUrl}` : ""} Si c'est déjà fait, ne tenez pas compte de ce message. Merci.`;
}
