import { describe, expect, it } from "vitest";
import { facturXMinimum, splitTtc } from "./invoice";

describe("splitTtc", () => {
  it("70 € TTC à 10 % → 63,64 € HT + 6,36 € de TVA", () => {
    expect(splitTtc(7000, 1000)).toEqual({ htCents: 6364, vatCents: 636 });
  });
  it("franchise (0 %) : TVA nulle", () => {
    expect(splitTtc(7000, 0)).toEqual({ htCents: 7000, vatCents: 0 });
  });
  it("taux inconnu : tout en HT, rien en TVA", () => {
    expect(splitTtc(5495, null)).toEqual({ htCents: 5495, vatCents: 0 });
  });
  it("HT + TVA = TTC, toujours", () => {
    for (const t of [1, 99, 1234, 5495, 99999]) {
      const { htCents, vatCents } = splitTtc(t, 1000);
      expect(htCents + vatCents).toBe(t);
    }
  });
});

describe("facturXMinimum", () => {
  const base = {
    number: "FA-2026-00001",
    issuedAt: new Date("2026-12-16T23:30:00Z"), // 17/12 à Paris
    sellerName: "Société A & Fils",
    sellerSiret: "12345678900011",
    sellerVat: "FR12345678901",
    buyerName: "Client <test>",
    htCents: 6364,
    vatCents: 636,
    ttcCents: 7000,
  };

  it("profil MINIMUM, facture commerciale, date de Paris au format AAAAMMJJ", () => {
    const x = facturXMinimum(base);
    expect(x.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(x).toContain("<ram:ID>urn:factur-x.eu:1p0:minimum</ram:ID>");
    expect(x).toContain("<ram:TypeCode>380</ram:TypeCode>");
    expect(x).toContain('<udt:DateTimeString format="102">20261217</udt:DateTimeString>');
  });

  it("montants au format 0.00 et SIREN tiré du SIRET", () => {
    const x = facturXMinimum(base);
    expect(x).toContain("<ram:TaxBasisTotalAmount>63.64</ram:TaxBasisTotalAmount>");
    expect(x).toContain('<ram:TaxTotalAmount currencyID="EUR">6.36</ram:TaxTotalAmount>');
    expect(x).toContain("<ram:GrandTotalAmount>70.00</ram:GrandTotalAmount>");
    expect(x).toContain("<ram:DuePayableAmount>70.00</ram:DuePayableAmount>");
    expect(x).toContain('<ram:ID schemeID="0002">123456789</ram:ID>');
    expect(x).toContain('<ram:ID schemeID="VA">FR12345678901</ram:ID>');
  });

  it("caractères spéciaux échappés", () => {
    const x = facturXMinimum(base);
    expect(x).toContain("<ram:Name>Société A &amp; Fils</ram:Name>");
    expect(x).toContain("<ram:Name>Client &lt;test&gt;</ram:Name>");
    expect(x).not.toContain("Client <test>");
  });

  it("sans SIRET ni numéro de TVA : blocs absents, jamais inventés", () => {
    const x = facturXMinimum({ ...base, sellerSiret: null, sellerVat: null });
    expect(x).not.toContain("SpecifiedLegalOrganization");
    expect(x).not.toContain("SpecifiedTaxRegistration");
  });
});
