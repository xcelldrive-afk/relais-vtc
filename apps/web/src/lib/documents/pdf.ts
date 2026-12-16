/**
 * Rendu PDF (A4) d'un document de course, avec pdf-lib et la police standard Helvetica.
 * Factures : le fichier Factur-X (profil MINIMUM) est joint. La conformité PDF/A-3 certifiée n'est pas encore assurée.
 */
import { facturXMinimum, splitTtc } from "@relais/shared";
import { AFRelationship, PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import { documentLayout, pdfSafe, type DocumentPdfData } from "./layout";

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 50;
const INK = rgb(0.07, 0.09, 0.11);
const MUTED = rgb(0.36, 0.4, 0.44);
const AMBER = rgb(0.72, 0.42, 0.06);
const GREEN = rgb(0.05, 0.42, 0.4);

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = pdfSafe(text).split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) <= width) line = next;
    else {
      if (line) lines.push(line);
      // mot plus long que la ligne : coupé
      let rest = w;
      while (font.widthOfTextAtSize(rest, size) > width && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(rest.slice(0, cut), size) > width) cut--;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function buildDocumentPdf(d: DocumentPdfData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const sections = documentLayout(d);
  const title = sections[0]!.lines[0]!;
  pdf.setTitle(pdfSafe(title));
  pdf.setAuthor(pdfSafe(d.seller.name));
  pdf.setCreator("Relais VTC");
  pdf.setProducer("Relais VTC");
  pdf.setCreationDate(d.issuedAt);

  let page = pdf.addPage(A4);
  const width = A4[0] - 2 * MARGIN;
  let y = A4[1] - MARGIN;
  const write = (text: string, font: PDFFont, size: number, color = INK) => {
    for (const l of wrap(text, font, size, width)) {
      if (y < MARGIN + size) {
        page = pdf.addPage(A4);
        y = A4[1] - MARGIN;
      }
      page.drawText(l, { x: MARGIN, y: y - size, size, font, color });
      y -= size * 1.4;
    }
  };

  for (const s of sections) {
    if (s.heading) {
      y -= 6;
      write(s.heading.toUpperCase(), bold, 9, MUTED);
    }
    s.lines.forEach((line, i) => {
      if (s.emphasis === "title") write(line, i === 0 ? bold : regular, i === 0 ? 18 : 10, i === 0 ? INK : MUTED);
      else if (s.emphasis === "warning") write(line, bold, 11, AMBER);
      else if (s.emphasis === "total") write(line, i === s.lines.length - 1 ? bold : regular, i === s.lines.length - 1 ? 13 : 11, i === s.lines.length - 1 ? GREEN : INK);
      else if (s.emphasis === "small") write(line, regular, 8, MUTED);
      else write(line, regular, 10.5);
    });
    y -= 8;
  }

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
