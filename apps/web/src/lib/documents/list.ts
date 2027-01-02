/**
 * Documents du mois d'un chauffeur : ceux qu'il a émis (factures, bons) et les factures reçues
 * (sous-traitance d'un collègue sur ses courses). Totaux HT/TVA/TTC des factures, export CSV pour le comptable.
 * La base décide de ce que le chauffeur peut lire (politique read_related).
 */
import { splitTtc } from "@relais/shared";
import { withUser } from "@/lib/db";
import { isPaymentMethod, PAYMENT_METHODS, type PaymentMethod } from "@/lib/rides/payment-methods";

export type DocumentKind = "facture" | "bon_reservation" | "bon_commande" | "devis" | "avoir";

export type DocumentRow = {
  id: string;
  kind: DocumentKind;
  title: string | null;
  number: string;
  issuedAt: Date;
  /** Client ou fournisseur : destinataire pour un document émis, émetteur pour une facture reçue. */
  counterpart: string;
  /** Vide pour un devis ou une facture libre. */
  bookingId: string | null;
  bookingReference: string;
  href: string;
  pdf: string;
  ttcCents: number | null;
  htCents: number | null;
  vatCents: number | null;
  /** -1 : plusieurs taux sur le même document. */
  vatBp: number | null;
  testMode: boolean;
  /** Règlement noté par le chauffeur (0094, 0105) ; vide s'il n'a rien noté. */
  paidOn: string | null;
  paidBy: PaymentMethod | null;
};

export type Totals = { htCents: number; vatCents: number; ttcCents: number; count: number };

export type MonthDocuments = { month: string; issued: DocumentRow[]; received: DocumentRow[]; totals: Totals; receivedTotals: Totals };

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Mois au fuseau de Paris, « AAAA-MM ». */
function parisMonth(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit" }).format(d).slice(0, 7);
}

/** Mois demandé, ou le mois en cours s'il est absent, mal formé, futur ou avant 2020. */
export function parseMonth(v: string | undefined, now: Date = new Date()): string {
  const current = parisMonth(now);
  if (!v || !MONTH.test(v) || v > current || v < "2020-01") return current;
  return v;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const i = y * 12 + (m - 1) + delta;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

const emptyTotals = (): Totals => ({ htCents: 0, vatCents: 0, ttcCents: 0, count: 0 });

function addTo(t: Totals, d: DocumentRow) {
  if ((d.kind !== "facture" && d.kind !== "avoir") || d.ttcCents === null) return;
  t.htCents += d.htCents!;
  t.vatCents += d.vatCents!;
  t.ttcCents += d.ttcCents;
  t.count += 1;
}

type Row = {
  id: string; kind: DocumentKind; title: string | null; number: string; issued_at: string | Date; recipient_label: string;
  issuer_driver_id: string | null; issuer_name: string | null; amount_cents: string | number | null; vat_bp: number | null;
  test_mode: boolean; booking_id: string; booking_reference: string; paid_on?: string | null; paid_by?: string | null;
};

type FreeRow = { id: string; kind: "devis" | "facture" | "avoir"; number: string; issued_at: string | Date; client_name: string; ht_cents: string; vat_cents: string; ttc_cents: string; test_mode: boolean; rates: number[]; paid_on?: string | null };

export async function listMonthDocuments(driverId: string, month: string): Promise<MonthDocuments> {
  const result: MonthDocuments = { month, issued: [], received: [], totals: emptyTotals(), receivedTotals: emptyTotals() };
  if (!MONTH.test(month)) return result;
  const start = `${month}-01`;
  const [rows, free = []] = await withUser(driverId, (sql) => [
    sql`SELECT d.id, d.kind, d.title, d.number, d.issued_at, d.recipient_label, d.issuer_driver_id, d.amount_cents, d.vat_bp, d.test_mode,
               b.id AS booking_id, b.reference AS booking_reference,
               CASE WHEN d.issuer_driver_id IS DISTINCT FROM ${driverId}::uuid
                    THEN (SELECT p.seller_name FROM app.document_pdf_data(d.id) p) END AS issuer_name,
               pay.paid_on::text AS paid_on, pay.method AS paid_by
        FROM app.documents d
        JOIN app.bookings b ON b.id = d.booking_id
        LEFT JOIN app.ride_payments pay ON pay.booking_id = b.id AND d.kind = 'facture' AND d.issuer_driver_id = b.owner_driver_id
        WHERE d.issued_at >= (${start}::date::timestamp AT TIME ZONE 'Europe/Paris')
          AND d.issued_at <  ((${start}::date + interval '1 month')::timestamp AT TIME ZONE 'Europe/Paris')
          AND (d.issuer_driver_id = ${driverId}::uuid OR (d.kind = 'facture' AND b.owner_driver_id = ${driverId}::uuid))
        ORDER BY d.issued_at, d.number`,
    sql`SELECT id, kind, number, issued_at, client_name, ht_cents, vat_cents, ttc_cents, test_mode, (SELECT array_agg(DISTINCT (l->>'vat')::int) FROM jsonb_array_elements(lines) l) AS rates, paid_on::text AS paid_on
        FROM app.free_documents
        WHERE issued_at >= (${start}::date::timestamp AT TIME ZONE 'Europe/Paris') AND issued_at < ((${start}::date + interval '1 month')::timestamp AT TIME ZONE 'Europe/Paris')`,
  ]);
  for (const r of rows as Row[]) {
    const mine = r.issuer_driver_id === driverId;
    const ttc = r.amount_cents === null ? null : Number(r.amount_cents);
    const split = ttc === null ? null : splitTtc(ttc, r.vat_bp);
    const doc: DocumentRow = {
      id: r.id, kind: r.kind, title: r.title, number: r.number, issuedAt: new Date(r.issued_at),
      counterpart: mine ? r.recipient_label : (r.issuer_name ?? "XCELL Cars and Services"),
      bookingId: r.booking_id, bookingReference: r.booking_reference, href: `/espace/courses/${r.booking_id}`, pdf: `/espace/documents/${r.id}/pdf`,
      ttcCents: ttc, htCents: split?.htCents ?? null, vatCents: split?.vatCents ?? null, vatBp: r.vat_bp, testMode: r.test_mode !== false, paidOn: r.paid_on ?? null, paidBy: isPaymentMethod(r.paid_by) ? r.paid_by : null,
    };
    if (mine) {
      result.issued.push(doc);
      addTo(result.totals, doc);
    } else if (doc.kind === "facture") {
      result.received.push(doc);
      addTo(result.receivedTotals, doc);
    }
  }
  for (const r of free as FreeRow[]) {
    const href = `/espace/documents/libre/${r.id}`;
    const doc: DocumentRow = {
      id: r.id, kind: r.kind, title: null, number: r.number, issuedAt: new Date(r.issued_at), counterpart: r.client_name, bookingId: null, bookingReference: "", href, pdf: `${href}/pdf`,
      ttcCents: Number(r.ttc_cents), htCents: Number(r.ht_cents), vatCents: Number(r.vat_cents), vatBp: r.rates.length === 1 ? r.rates[0]! : -1, testMode: r.test_mode !== false, paidOn: r.paid_on ?? null, paidBy: null,
    };
    result.issued.push(doc);
    addTo(result.totals, doc);
  }
  result.issued.sort((a, b) => a.issuedAt.getTime() - b.issuedAt.getTime());
  return result;
}

const KIND_LABELS: Record<DocumentKind, string> = {
  facture: "Facture émise", bon_reservation: "Bon de réservation", bon_commande: "Bon de commande", devis: "Devis", avoir: "Avoir",
};

const euros = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));
const rate = (bp: number | null) => (bp === null ? "" : bp < 0 ? "plusieurs taux" : `${String(bp / 100).replace(".", ",")} %`);
const frDate = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);

/** Cellule CSV sûre : formule neutralisée, guillemets si besoin. */
export function csvCell(v: string): string {
  // Un montant négatif (avoir) reste un nombre pour le tableur.
  const safe = /^[=+\-@\t\r]/.test(v) && !/^-\d+,\d{2}$/.test(v) ? `'${v}` : v;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV pour Excel (France) : BOM UTF-8, séparateur « ; », virgule décimale, fins de ligne CRLF. */
export function documentsCsv(m: MonthDocuments): string {
  const header = ["Type", "Numéro", "Date", "Client ou fournisseur", "Course", "Montant HT", "TVA", "Taux de TVA", "Montant TTC", "Mode test", "Réglé le", "Moyen de règlement"];
  const line = (d: DocumentRow, type: string) =>
    [type, d.number, frDate(d.issuedAt), d.counterpart, d.bookingReference, euros(d.htCents), euros(d.vatCents),
      d.ttcCents === null ? "" : rate(d.vatBp ?? 0), euros(d.ttcCents), d.testMode ? "oui" : "non", d.paidOn ? d.paidOn.split("-").reverse().join("/") : "", d.paidBy ? PAYMENT_METHODS[d.paidBy] : ""].map(csvCell).join(";");
  const lines = [header.join(";"), ...m.issued.map((d) => line(d, KIND_LABELS[d.kind])), ...m.received.map((d) => line(d, "Facture reçue"))];
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
