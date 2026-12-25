/**
 * Rendu PDF (A4) d'un document de course.
 * Factures : le fichier Factur-X (profil MINIMUM) est joint. La conformité PDF/A-3 certifiée n'est pas encore assurée.
 */
import { facturXMinimum, splitTtc } from "@relais/shared";
import { AFRelationship, type PDFDocument } from "pdf-lib";
import type { FreeDocument } from "./free";
import { documentLayout, type DocumentPdfData } from "./layout";
import type { Logo, Seller } from "./letterhead";
import { freePaper, ridePaper } from "./paper";
import { paperPdf } from "./paper-pdf";
import { renderSectionsPdf } from "./render";

async function attachFacturX(pdf: PDFDocument, i: Parameters<typeof facturXMinimum>[0]): Promise<void> {
  await pdf.attach(new TextEncoder().encode(facturXMinimum(i)), "factur-x.xml", {
    mimeType: "text/xml", description: "Factur-X (profil MINIMUM)", creationDate: i.issuedAt, modificationDate: i.issuedAt, afRelationship: AFRelationship.Data,
  });
}

/** Devis, facture ou avoir libre. Le fichier Factur-X accompagne seulement une facture émise. */
export async function buildFreePdf(d: FreeDocument, seller: Seller, logo: Logo | null): Promise<Uint8Array> {
  const pdf = await paperPdf(freePaper(d, seller, logo), d.issuedAt ?? new Date());
  if (d.kind === "facture" && d.number && d.issuedAt) {
    await attachFacturX(pdf, {
      number: d.number, issuedAt: d.issuedAt, sellerName: seller.name, sellerSiret: seller.siret, sellerVat: seller.vatRegime === "assujetti" ? seller.vatNumber : null, buyerName: d.clientName,
      htCents: d.htCents, vatCents: d.vatCents, ttcCents: d.ttcCents,
    });
  }
  return pdf.save({ useObjectStreams: false });
}

/** Document de course ; `head` : en-tête de l'émetteur. Sans lui (document émis par XCELL), présentation simple. */
export async function buildDocumentPdf(d: DocumentPdfData, head?: { seller: Seller; logo: Logo | null } | null): Promise<Uint8Array> {
  const sections = documentLayout(d);
  const pdf = head ? await paperPdf(ridePaper(d, head.seller, head.logo), d.issuedAt) : await renderSectionsPdf(sections, { title: sections[0]!.lines[0]!, author: d.seller.name, createdAt: d.issuedAt });

  if (d.kind === "facture" && d.amountCents !== null) {
    const { htCents, vatCents } = splitTtc(d.amountCents, d.vatBp);
    await attachFacturX(pdf, {
      number: d.number, issuedAt: d.issuedAt, sellerName: d.seller.name, sellerSiret: d.seller.siret,
      sellerVat: d.seller.vatRegime === "assujetti" ? d.seller.vatNumber : null, buyerName: d.recipient,
      htCents, vatCents, ttcCents: d.amountCents,
    });
  }
  return pdf.save({ useObjectStreams: false });
}
