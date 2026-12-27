/** Relevé mensuel d'un client (migration 0113) : courses faites, factures et règlements notés. Ce n'est pas une facture. */
import { formatEuros } from "@relais/shared";
import { monthLabel } from "@/lib/business-statement";
import { withUser } from "@/lib/db";
import type { Section } from "@/lib/documents/layout";
import { csvCell } from "@/lib/documents/list";
import { renderSectionsPdf } from "@/lib/documents/render";
import { isPaymentMethod, PAYMENT_METHODS, type PaymentMethod } from "@/lib/rides/payment-methods";

export type StatementRide = {
  id: string; reference: string; absent: boolean; pickupAt: Date; from: string; to: string; passenger: string | null;
  cents: number; leftCents: number; invoice: string | null; noted: boolean; method: PaymentMethod | null; paidOn: string | null;
};
export type StatementExtra = { id: string; credit: boolean; number: string; issuedAt: Date; cents: number; paidOn: string | null };
export type ClientStatement = {
  client: string; company: string | null; month: string; issuedAt: Date; seller: { name: string; address: string | null; siret: string | null };
  rides: StatementRide[]; extras: StatementExtra[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Raw = Record<string, unknown>;
const text = (v: unknown) => (v == null || v === "" ? null : String(v));

/** null : ce client n'est pas dans le fichier du chauffeur. */
export async function getClientStatement(driverId: string, clientId: string, month: string, now: Date = new Date()): Promise<ClientStatement | null> {
  if (!UUID.test(clientId)) return null;
  const start = `${month}-01`;
  const [who, rides, extras] = await withUser(driverId, (sql) => [
    sql`SELECT c.full_name, c.company, d.company_name, d.billing_address, d.siret FROM app.clients c JOIN app.drivers d ON d.id = c.owner_driver_id WHERE c.id = ${clientId}::uuid AND c.owner_driver_id = ${driverId}`,
    sql`SELECT booking_id, reference, status, pickup_at, pickup_address, dropoff_address, passenger, due_cents, left_cents, invoice_number, noted, method, paid_on::text AS paid_on FROM app.my_client_statement(${clientId}::uuid, ${start}::date)`,
    sql`SELECT id, kind, number, issued_at, ttc_cents, paid_on::text AS paid_on FROM app.free_documents
        WHERE client_id = ${clientId}::uuid AND kind IN ('facture', 'avoir') AND number IS NOT NULL
          AND issued_at >= (${start}::date::timestamp AT TIME ZONE 'Europe/Paris') AND issued_at < ((${start}::date + interval '1 month')::timestamp AT TIME ZONE 'Europe/Paris') ORDER BY issued_at`,
  ]);
  const w = (who as Raw[])[0];
  if (!w) return null;
  return {
    client: String(w.full_name), company: text(w.company), month, issuedAt: now, seller: { name: String(w.company_name), address: text(w.billing_address), siret: text(w.siret) },
    rides: (rides as Raw[]).map((r) => ({
      id: String(r.booking_id), reference: String(r.reference), absent: r.status === "no_show", pickupAt: new Date(r.pickup_at as string), from: String(r.pickup_address), to: String(r.dropoff_address), passenger: text(r.passenger),
      cents: Number(r.due_cents), leftCents: Number(r.left_cents), invoice: text(r.invoice_number), noted: r.noted === true, method: isPaymentMethod(r.method) ? r.method : null, paidOn: text(r.paid_on),
    })),
    extras: (extras as Raw[]).map((x) => ({ id: String(x.id), credit: x.kind === "avoir", number: String(x.number), issuedAt: new Date(x.issued_at as string), cents: Number(x.ttc_cents), paidOn: text(x.paid_on) })),
  };
}

/** « noted » : le chauffeur a dit ce qu'il en est. Sans réponse, on ne dit jamais au client qu'il doit cette somme. */
export type RideState = "reglee" | "due" | "inconnu";
export const rideState = (r: StatementRide): RideState => (r.leftCents === 0 ? "reglee" : r.noted ? "due" : "inconnu");

export function statementTotals(s: ClientStatement) {
  const cents = [...s.rides, ...s.extras].reduce((t, x) => t + x.cents, 0);
  const due = s.rides.filter((r) => rideState(r) === "due").reduce((t, r) => t + r.leftCents, 0);
  return { cents, dueCents: due, unknown: s.rides.filter((r) => rideState(r) === "inconnu").length };
}

const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
const frDay = (d: string) => d.split("-").reverse().join("/");
const plain = (c: number) => (c / 100).toFixed(2).replace(".", ",");
const courses = (n: number) => `${n} course${n > 1 ? "s" : ""}`;
/** Ce que le client lit : rien tant que le chauffeur n'a rien noté. */
export function stateText(r: StatementRide): string {
  if (r.leftCents > 0) return r.noted ? `à régler${r.leftCents < r.cents ? ` : ${formatEuros(r.leftCents)}` : ""}` : "";
  return r.paidOn ? `réglée le ${frDay(r.paidOn)}${r.method ? ` (${PAYMENT_METHODS[r.method].toLowerCase()})` : ""}` : "réglée";
}

export function clientStatementLayout(s: ClientStatement): Section[] {
  const t = statementTotals(s), named = (r: StatementRide) => (r.passenger && r.passenger !== s.client ? `, ${r.passenger}` : "");
  return [
    { emphasis: "title", lines: ["Relevé mensuel des courses", s.company ? `${s.company}, ${s.client}` : s.client, `Période : ${monthLabel(s.month)}`] },
    { heading: "Chauffeur", lines: [s.seller.name, ...(s.seller.address ? s.seller.address.split("\n") : []), ...(s.seller.siret ? [`SIRET ${s.seller.siret}`] : [])] },
    { heading: "Courses", lines: s.rides.length ? s.rides.map((r) => [
      `${day(r.pickupAt)}, ${r.reference}${named(r)} : ${r.from} vers ${r.to}. ${r.absent ? "Client absent, " : ""}${formatEuros(r.cents)} TTC`, r.invoice && `facture ${r.invoice}`, stateText(r)].filter(Boolean).join(", ")) : ["Aucune course sur la période."] },
    ...(s.extras.length ? [{ heading: "Autres factures", lines: s.extras.map((x) => `${day(x.issuedAt)}, ${x.credit ? "avoir" : "facture"} ${x.number} : ${formatEuros(x.cents)} TTC${x.paidOn ? `, réglée le ${frDay(x.paidOn)}` : ""}`) }] : []),
    { emphasis: "total", lines: [...(t.dueCents > 0 ? [`Courses à régler : ${formatEuros(t.dueCents)} TTC`] : []), `Total du mois : ${courses(s.rides.length)}, ${formatEuros(t.cents)} TTC`] },
    { emphasis: "small", lines: [`Relevé établi le ${day(s.issuedAt)}. Ce n'est pas une facture${s.rides.every((r) => r.invoice) ? " : chaque course a la sienne" : ""}. Mode test : aucun paiement réel.`] },
  ];
}

export async function buildClientStatementPdf(s: ClientStatement): Promise<Uint8Array> {
  const pdf = await renderSectionsPdf(clientStatementLayout(s), { title: `Relevé des courses ${s.company ?? s.client} ${s.month}`, author: s.seller.name, createdAt: s.issuedAt });
  return pdf.save({ useObjectStreams: false });
}

/** CSV pour Excel (France). */
export function clientStatementCsv(s: ClientStatement): string {
  const rows = [
    ["Date", "Référence", "Passager", "Départ", "Arrivée", "État", "Montant TTC", "Facture", "Règlement"],
    ...s.rides.map((r) => [day(r.pickupAt), r.reference, r.passenger ?? "", r.from, r.to, r.absent ? "Client absent" : "Terminée", plain(r.cents), r.invoice ?? "", stateText(r)]),
    ...s.extras.map((x) => [day(x.issuedAt), "", "", "", "", x.credit ? "Avoir" : "Facture", plain(x.cents), x.number, x.paidOn ? `réglée le ${frDay(x.paidOn)}` : ""]),
    ["Total", "", "", "", "", "", plain(statementTotals(s).cents), "", ""],
  ];
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
}
