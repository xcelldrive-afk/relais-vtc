import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { DocumentPdfData } from "./layout";
import { buildDocumentPdf } from "./pdf";

const invoice: DocumentPdfData = {
  kind: "facture", title: "Facture de transport", number: "FA-2026-00001", issuedAt: new Date("2026-12-19T23:40:00Z"),
  amountCents: 7000, vatBp: 1000, testMode: true, recipient: "Client & Fils <test>",
  seller: { name: "Société A", address: "1 rue de Test, 44000 Nantes", siret: "12345678900011", vatRegime: "assujetti", vatNumber: "FR12345678901", vtcRegistry: "EVTC044000001" },
  booking: { reference: "RV-2612-000013", bookedAt: new Date("2026-12-16T20:47:00Z"), pickupAddress: "Gare de Nantes → quai 1", dropoffAddress: "Aéroport Nantes Atlantique, ".repeat(6), pickupAt: new Date("2026-12-19T22:00:00Z"), passengers: 2 },
  vehicle: { label: "Toyota Corolla", plate: "BB-456-BB" },
};

const raw = (b: Uint8Array) => Buffer.from(b).toString("latin1");

describe("buildDocumentPdf", () => {
  it("facture : PDF d'une page, titre, et Factur-X joint", async () => {
    const bytes = await buildDocumentPdf(invoice);
    expect(raw(bytes).startsWith("%PDF-")).toBe(true);
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toBe("Facture de transport n° FA-2026-00001");
    expect(raw(bytes)).toContain("factur-x.xml");
  });

  it("bon de réservation : pas de fichier Factur-X", async () => {
    const bytes = await buildDocumentPdf({ ...invoice, kind: "bon_reservation", title: null, number: "BR-2026-00001", amountCents: null, vatBp: null });
    expect(raw(bytes)).not.toContain("factur-x.xml");
  });

  it("textes longs et caractères spéciaux : aucun plantage", async () => {
    await expect(buildDocumentPdf({ ...invoice, recipient: "Ünïcödé 😀 ✓ Łódź" })).resolves.toBeInstanceOf(Uint8Array);
  });
});
