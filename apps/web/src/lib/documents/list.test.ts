import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { documentsCsv, listMonthDocuments, parseMonth, shiftMonth } = await import("./list");

const D = "11111111-1111-1111-1111-111111111111";
const O = "33333333-3333-3333-3333-333333333333";
const NOW = new Date("2026-12-17T16:00:00Z");

beforeEach(() => db.reset());

describe("parseMonth", () => {
  it.each([
    [undefined, "2026-12"],
    ["", "2026-12"],
    ["2026-13", "2026-12"],
    ["2026-1", "2026-12"],
    ["2027-01", "2026-12"],
    ["1999-05", "2026-12"],
    ["2026-11", "2026-11"],
    ["2025-02", "2025-02"],
  ])("%s → %s", (v, expected) => {
    expect(parseMonth(v, NOW)).toBe(expected);
  });

  it("au fuseau de Paris : le 31/12 à 23 h 30 UTC, c'est déjà janvier", () => {
    expect(parseMonth("2027-01", new Date("2026-12-31T23:30:00Z"))).toBe("2027-01");
  });
});

describe("shiftMonth", () => {
  it.each([
    ["2026-12", 1, "2027-01"],
    ["2026-01", -1, "2025-12"],
    ["2026-06", 0, "2026-06"],
  ])("%s %d → %s", (m, d, expected) => {
    expect(shiftMonth(m, d as number)).toBe(expected);
  });
});

const row = (over: Record<string, unknown>) => ({
  id: "d1", kind: "facture", title: "Facture de transport", number: "F-2026-00001", issued_at: "2026-12-05T09:00:00Z",
  recipient_label: "Jeanne Martin", issuer_driver_id: D, issuer_name: null, amount_cents: "7000", vat_bp: 1000, test_mode: true,
  booking_id: "b1", booking_reference: "RV-2612-000001", ...over,
});

describe("listMonthDocuments", () => {
  it("borne la requête au mois de Paris, sous la session du chauffeur", async () => {
    db.replies.push([[]]);
    await listMonthDocuments(D, "2026-12");
    expect(db.calls[0]!.userId).toBe(D);
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("Europe/Paris");
    expect(q.values).toContain("2026-12-01");
  });

  it("sépare émis et reçus ; totaux sur les factures seulement", async () => {
    db.replies.push([[
      row({}),
      row({ id: "d2", kind: "bon_reservation", title: null, number: "BR-2026-00001", amount_cents: null, vat_bp: null }),
      row({ id: "d3", number: "F-2026-00002", amount_cents: "5000", vat_bp: 0 }),
      row({ id: "d4", title: "Facture de sous-traitance", issuer_driver_id: O, issuer_name: "WMN VTC", recipient_label: "XCELL CARS", amount_cents: "5495" }),
    ]]);
    const m = await listMonthDocuments(D, "2026-12");
    expect(m.issued.map((d) => d.id)).toEqual(["d1", "d2", "d3"]);
    expect(m.received.map((d) => d.id)).toEqual(["d4"]);
    expect(m.issued[0]).toMatchObject({ ttcCents: 7000, htCents: 6364, vatCents: 636, counterpart: "Jeanne Martin", testMode: true });
    expect(m.issued[1]).toMatchObject({ ttcCents: null, htCents: null, vatCents: null });
    expect(m.received[0]).toMatchObject({ counterpart: "WMN VTC", ttcCents: 5495 });
    expect(m.totals).toEqual({ htCents: 11364, vatCents: 636, ttcCents: 12000, count: 2 });
    expect(m.receivedTotals).toEqual({ htCents: 4995, vatCents: 500, ttcCents: 5495, count: 1 });
  });

  it("mois mal formé : aucune requête, liste vide", async () => {
    const m = await listMonthDocuments(D, "2026-99");
    expect(db.calls).toHaveLength(0);
    expect(m.issued).toEqual([]);
  });
});

describe("documentsCsv", () => {
  it("BOM, en-tête, « ; », virgule décimale, date française", async () => {
    db.replies.push([[row({}), row({ id: "d4", issuer_driver_id: O, issuer_name: "WMN VTC", amount_cents: "5495" })]]);
    const csv = documentsCsv(await listMonthDocuments(D, "2026-12"));
    const lines = csv.split("\r\n");
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(lines[0]).toBe("\uFEFFType;Numéro;Date;Client ou fournisseur;Course;Montant HT;TVA;Taux de TVA;Montant TTC;Mode test;Réglé le;Moyen de règlement");
    expect(lines[1]).toBe("Facture émise;F-2026-00001;05/12/2026;Jeanne Martin;RV-2612-000001;63,64;6,36;10 %;70,00;oui;;");
    expect(lines[2]).toBe("Facture reçue;F-2026-00001;05/12/2026;WMN VTC;RV-2612-000001;49,95;5,00;10 %;54,95;oui;;");
  });

  it("date et moyen de règlement notés par le chauffeur", async () => {
    db.replies.push([[row({ paid_on: "2026-12-07", paid_by: "virement" })]]);
    const lines = documentsCsv(await listMonthDocuments(D, "2026-12")).split("\r\n");
    expect(lines[1]).toMatch(/;oui;07\/12\/2026;Virement$/);
  });

  it("guillemets autour de ; et \" ; apostrophe devant une formule", async () => {
    db.replies.push([[row({ recipient_label: 'SARL "Le Port"; quai 2' }), row({ id: "d5", recipient_label: "=HYPERLINK(\"x\")" })]]);
    const lines = documentsCsv(await listMonthDocuments(D, "2026-12")).split("\r\n");
    expect(lines[1]).toContain(';"SARL ""Le Port""; quai 2";');
    expect(lines[2]).toContain(";\"'=HYPERLINK(\"\"x\"\")\";");
  });
});
