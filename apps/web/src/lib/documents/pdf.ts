/**
 * Rendu PDF (A4) d'un document de course.
 * Factures : le fichier Factur-X (profil MINIMUM) est joint. La conformité PDF/A-3 certifiée n'est pas encore assurée.
 */
import { facturXMinimum, splitTtc } from "@relais/shared";
import { AFRelationship } from "pdf-lib";
import { documentLayout, type DocumentPdfData } from "./layout";
import { renderSectionsPdf } from "./render";

export async function buildDocumentPdf(d: DocumentPdfData): Promise<Uint8Array> {
  const sections = documentLayout(d);
  const pdf = await renderSectionsPdf(sections, { title: sections[0]!.lines[0]!, author: d.seller.name, createdAt: d.issuedAt });

  if (d.kind === "facture" && d.amountCents !== null) {
    const { htCents, vatCents } = splitTtc(d.amountCents, d.vatBp);
    const xml = facturXMinimum({
      number: d.number, issuedAt: d.issuedAt, sellerName: d.seller.name, sellerSiret: d.seller.siret,
      sellerVat: d.seller.vatRegime === "assujetti" ? d.seller.vatNumber : null, buyerName: d.recipient,
      htCents, vatCents, ttcCents: d.amountCents,
    });
    await pdf.attach(new TextEncoder().encode(xml), "factur-x.xml", {
      mimeType: "text/xml",
      description: "Factur-X (profil MINIMUM)",
      creationDate: d.issuedAt,
      modificationDate: d.issuedAt,
      afRelationship: AFRelationship.Data,
    });
  }
  return pdf.save({ useObjectStreams: false });
}
