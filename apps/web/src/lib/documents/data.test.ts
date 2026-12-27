import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { getDocumentPdfData } = await import("./data");

const D = "11111111-1111-1111-1111-111111111111";
const DOC = "33333333-3333-3333-3333-333333333333";

beforeEach(() => db.reset());

describe("getDocumentPdfData", () => {
  it("identifiant invalide : null sans requête", async () => {
    await expect(getDocumentPdfData(D, "x")).resolves.toBeNull();
    expect(db.calls).toHaveLength(0);
  });

  it("document invisible (aucune ligne) : null", async () => {
    db.replies.push([[]]);
    await expect(getDocumentPdfData(D, DOC)).resolves.toBeNull();
    expect(db.calls[0]!.queries[0]!.text).toContain("app.document_pdf_data(");
    expect(db.calls[0]!.userId).toBe(D);
  });

  it("ligne convertie", async () => {
    db.replies.push([[{
      kind: "facture", title: "Facture de transport", number: "FA-2026-00001", issued_at: "2026-12-19T23:40:00Z", amount_cents: "7000", vat_bp: 1000, test_mode: true,
      recipient: "Client", seller_name: "Société A", seller_address: null, seller_siret: "12345678900011", seller_vat_regime: "assujetti",
      seller_vat_number: null, seller_vtc_registry: null, booking_reference: "RV-1", booked_at: "2026-12-16T20:47:00Z", pickup_address: "Gare",
      dropoff_address: "Aéroport", pickup_at: "2026-12-19T22:00:00Z", passengers: 2, vehicle_label: null, vehicle_plate: null,
    }]]);
    const d = await getDocumentPdfData(D, DOC);
    expect(d).toMatchObject({ kind: "facture", amountCents: 7000, vatBp: 1000, seller: { name: "Société A", address: null, vatRegime: "assujetti" }, booking: { reference: "RV-1", passengers: 2 } });
    expect(d!.issuedAt).toEqual(new Date("2026-12-19T23:40:00Z"));
  });
});
