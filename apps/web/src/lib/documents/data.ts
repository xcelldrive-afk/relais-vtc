import { withUser } from "@/lib/db";
import type { DocumentPdfData, InvoiceDetails } from "./layout";
import { decodeLogo, type Logo, type Seller } from "./letterhead";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = {
  kind: DocumentPdfData["kind"]; title: string | null; number: string; issued_at: string | Date; amount_cents: string | number | null;
  vat_bp: number | null; test_mode: boolean; recipient: string; seller_name: string | null; seller_address: string | null;
  seller_siret: string | null; seller_vat_regime: "franchise" | "assujetti" | null; seller_vat_number: string | null; seller_vtc_registry: string | null;
  booking_reference: string; booked_at: string | Date; pickup_address: string; dropoff_address: string; pickup_at: string | Date;
  passengers: number; vehicle_label: string | null; vehicle_plate: string | null;
};

/** Données d'un document pour son PDF ; null si le chauffeur ne peut pas le lire (règle appliquée par la base). */
export async function getDocumentPdfData(driverId: string, documentId: string): Promise<DocumentPdfData | null> {
  if (!UUID.test(documentId)) return null;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.document_pdf_data(${documentId})`]);
  const r = (rows as Row[])[0];
  if (!r) return null;
  const details = r.kind !== "facture" ? null : await withUser(driverId, (sql) => [sql`SELECT app.invoice_details(${documentId}) AS d`]).then(([x]) => (x as { d: InvoiceDetails | null }[])[0]?.d ?? null);
  return {
    details, kind: r.kind, title: r.title, number: r.number, issuedAt: new Date(r.issued_at),
    amountCents: r.amount_cents === null ? null : Number(r.amount_cents), vatBp: r.vat_bp, testMode: r.test_mode !== false, recipient: r.recipient,
    seller: {
      name: r.seller_name ?? "XCELL Cars and Services", address: r.seller_address, siret: r.seller_siret,
      vatRegime: r.seller_vat_regime, vatNumber: r.seller_vat_number, vtcRegistry: r.seller_vtc_registry,
    },
    booking: {
      reference: r.booking_reference, bookedAt: new Date(r.booked_at), pickupAddress: r.pickup_address, dropoffAddress: r.dropoff_address,
      pickupAt: new Date(r.pickup_at), passengers: Number(r.passengers),
    },
    vehicle: { label: r.vehicle_label, plate: r.vehicle_plate },
  };
}

/** En-tête de l'émetteur du document (0094). En panne ou absent : le document garde sa présentation simple. */
export async function getDocumentHead(driverId: string, documentId: string): Promise<{ seller: Seller; logo: Logo | null } | null> {
  if (!UUID.test(documentId)) return null;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT * FROM app.document_letterhead(${documentId})`]);
  const r = (rows as { seller: Seller; logo: string | null; logo_type: string | null }[])[0];
  return r ? { seller: r.seller, logo: decodeLogo(r.logo, r.logo_type) } : null;
}
