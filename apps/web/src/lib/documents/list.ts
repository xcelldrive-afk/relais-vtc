/**
 * Documents du mois d'un chauffeur : ceux qu'il a émis (factures, bons) et les factures reçues
 * (sous-traitance d'un collègue sur ses courses). Totaux HT/TVA/TTC des factures, export CSV pour le comptable.
 * La base décide de ce que le chauffeur peut lire (politique read_related).
 */
import { splitTtc } from "@relais/shared";
import { withUser } from "@/lib/db";

export type DocumentKind = "facture" | "bon_reservation" | "bon_commande" | "devis";

export type DocumentRow = {
  id: string;
  kind: DocumentKind;
  title: string | null;
  number: string;
  issuedAt: Date;
  /** Client ou fournisseur : destinataire pour un document émis, émetteur pour une facture reçue. */
  counterpart: string;
  bookingId: string;
  bookingReference: string;
  ttcCents: number | null;
  htCents: number | null;
  vatCents: number | null;
  vatBp: number | null;
  testMode: boolean;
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
  if (d.kind !== "facture" || d.ttcCents === null) return;
  t.htCents += d.htCents!;
  t.vatCents += d.vatCents!;
  t.ttcCents += d.ttcCents;
  t.count += 1;
}

type Row = {
  id: string; kind: DocumentKind; title: string | null; number: string; issued_at: string | Date; recipient_label: string;
  issuer_driver_id: string | null; issuer_name: string | null; amount_cents: string | number | null; vat_bp: number | null;
  test_mode: boolean; booking_id: string; booking_reference: string;
};

export async function listMonthDocuments(driverId: string, month: string): Promise<MonthDocuments> {
  const result: MonthDocuments = { month, issued: [], received: [], totals: emptyTotals(), receivedTotals: emptyTotals() };
  if (!MONTH.test(month)) return result;
  const start = `${month}-01`;
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT d.id, d.kind, d.title, d.number, d.issued_at, d.recipient_label, d.issuer_driver_id, d.amount_cents, d.vat_bp, d.test_mode,
               b.id AS booking_id, b.reference AS booking_reference,
               CASE WHEN d.issuer_driver_id IS DISTINCT FROM ${driverId}::uuid
                    THEN (SELECT p.seller_name FROM app.document_pdf_data(d.id) p) END AS issuer_name
        FROM app.documents d
        JOIN app.bookings b ON b.id = d.booking_id
        WHERE d.issued_at >= (${start}::date::timestamp AT TIME ZONE 'Europe/Paris')
          AND d.issued_at <  ((${start}::date + interval '1 month')::timestamp AT TIME ZONE 'Europe/Paris')
          AND (d.issuer_driver_id = ${driverId}::uuid OR (d.kind = 'facture' AND b.owner_driver_id = ${driverId}::uuid))
        ORDER BY d.issued_at, d.number`,
  ]);
  for (const r of rows as Row[]) {
    const mine = r.issuer_driver_id === driverId;
    const ttc = r.amount_cents === null ? null : Number(r.amount_cents);
    const split = ttc === null ? null : splitTtc(ttc, r.vat_bp);
    const doc: DocumentRow = {
      id: r.id, kind: r.kind, title: r.title, number: r.number, issuedAt: new Date(r.issued_at),
      counterpart: mine ? r.recipient_label : (r.issuer_name ?? "XCELL Cars and Services"),
      bookingId: r.booking_id, bookingReference: r.booking_reference,
      ttcCents: ttc, htCents: split?.htCents ?? null, vatCents: split?.vatCents ?? null, vatBp: r.vat_bp, testMode: r.test_mode !== false,
    };
    if (mine) {
      result.issued.push(doc);
      addTo(result.totals, doc);
    } else if (doc.kind === "facture") {
      result.received.push(doc);
      addTo(result.receivedTotals, doc);
    }
  }
  return result;
}

const KIND_LABELS: Record<DocumentKind, string> = {
  facture: "Facture émise", bon_reservation: "Bon de réservation", bon_commande: "Bon de commande", devis: "Devis",
};

const euros = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));
const rate = (bp: number | null) => (bp === null ? "" : `${String(bp / 100).replace(".", ",")} %`);
const frDate = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric" }).format(d);

/** Cellule CSV sûre : formule neutralisée, guillemets si besoin. */
export function csvCell(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV pour Excel (France) : BOM UTF-8, séparateur « ; », virgule décimale, fins de ligne CRLF. */
export function documentsCsv(m: MonthDocuments): string {
  const header = ["Type", "Numéro", "Date", "Client ou fournisseur", "Course", "Montant HT", "TVA", "Taux de TVA", "Montant TTC", "Mode test"];
  const line = (d: DocumentRow, type: string) =>
    [type, d.number, frDate(d.issuedAt), d.counterpart, d.bookingReference, euros(d.htCents), euros(d.vatCents),
      d.ttcCents === null ? "" : rate(d.vatBp ?? 0), euros(d.ttcCents), d.testMode ? "oui" : "non"].map(csvCell).join(";");
  const lines = [header.join(";"), ...m.issued.map((d) => line(d, KIND_LABELS[d.kind])), ...m.received.map((d) => line(d, "Facture reçue"))];
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
