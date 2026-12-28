/**
 * Facture remise au client (migration 0095) : par son lien de suivi, une fois la course close.
 * La base décide : facture du chauffeur qui détient le client, société complète. Sinon, rien n'est proposé.
 */
import { sqlOwner, withUser } from "@/lib/db";
import type { DocumentPdfData, InvoiceDetails } from "./layout";
import { decodeLogo, type Logo, type Seller } from "./letterhead";

const TOKEN = /^[A-Za-z0-9_-]{24}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = {
  kind: DocumentPdfData["kind"]; title: string | null; number: string; issued_at: string | Date; amount_cents: string | number; vat_bp: number; test_mode: boolean; recipient: string;
  seller: Seller; logo: string | null; logo_type: string | null; booking_reference: string; booked_at: string | Date; pickup_address: string; dropoff_address: string; pickup_at: string | Date; passengers: number;
};

export async function getClientInvoice(token: string): Promise<{ data: DocumentPdfData; head: { seller: Seller; logo: Logo | null } } | null> {
  if (!TOKEN.test(token)) return null;
  const [r] = (await sqlOwner()`SELECT * FROM app.public_ride_invoice(${token})`) as Row[];
  if (!r) return null;
  const [x] = (await sqlOwner()`SELECT app.public_invoice_details(${token}) AS d`) as { d: InvoiceDetails | null }[];
  const { name, address, siret, vatRegime, vatNumber, vtcRegistry } = r.seller;
  return {
    data: {
      details: x?.d ?? null,
      kind: r.kind, title: r.title, number: r.number, issuedAt: new Date(r.issued_at), amountCents: Number(r.amount_cents), vatBp: r.vat_bp, testMode: r.test_mode !== false, recipient: r.recipient,
      seller: { name, address, siret, vatRegime, vatNumber, vtcRegistry },
      booking: { reference: r.booking_reference, bookedAt: new Date(r.booked_at), pickupAddress: r.pickup_address, dropoffAddress: r.dropoff_address, pickupAt: new Date(r.pickup_at), passengers: Number(r.passengers) },
      vehicle: { label: null, plate: null },
    },
    head: { seller: r.seller, logo: decodeLogo(r.logo, r.logo_type) },
  };
}

/** Jetons dont la facture est prête. En panne ou avant la migration : aucune, le reste de la page s'affiche. */
export async function invoicesReady(tokens: (string | null)[]): Promise<Set<string>> {
  const valid = tokens.filter((t): t is string => !!t && TOKEN.test(t));
  if (valid.length === 0) return new Set();
  try {
    const rows = (await sqlOwner()`SELECT t FROM app.public_invoices_ready(${valid}::text[]) t`) as { t: string }[];
    return new Set(rows.map((r) => r.t));
  } catch {
    return new Set();
  }
}

/** Côté chauffeur : faux si sa facture existe mais que sa société est incomplète ; null si sans objet. */
export async function clientInvoiceVisible(driverId: string, bookingId: string): Promise<boolean | null> {
  if (!UUID.test(bookingId)) return null;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT app.my_client_invoice_visible(${bookingId}) AS v`]);
  return (rows as { v: boolean | null }[])[0]?.v ?? null;
}
