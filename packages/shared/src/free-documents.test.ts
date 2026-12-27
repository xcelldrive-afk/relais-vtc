import { expect, it } from "vitest";
import { formatHundredths, freeTotals, lineTotal, parseHundredths, parseIban } from "./free-documents";

it("totaux : deux taux, remise et quantité à virgule, comme la base", () => {
  const t = freeTotals([{ label: "a", qty: 100, unit: 7000, vat: 1000 }, { label: "b", qty: 250, unit: 6000, vat: 2000 }, { label: "c", qty: 100, unit: -1000, vat: 1000 }]);
  expect(t).toMatchObject({ ttcCents: 21000, htCents: 17955, vatCents: 3045 });
  expect(t.shares.map((s) => [s.vat, s.ttcCents])).toEqual([[1000, 6000], [2000, 15000]]);
});
it("un avoir est l'exact opposé de sa facture, arrondis compris", () => {
  const lines = [{ label: "a", qty: 33, unit: 1050, vat: 1000 }, { label: "b", qty: 150, unit: 333, vat: 2000 }];
  const a = freeTotals(lines), b = freeTotals(lines.map((l) => ({ ...l, unit: -l.unit })));
  expect([b.htCents, b.vatCents, b.ttcCents]).toEqual([-a.htCents, -a.vatCents, -a.ttcCents]);
  expect(lineTotal({ qty: 150, unit: 333 })).toBe(500);
});
it("saisie des montants", () => {
  expect(["12,50", "1 250", "-10", "70 €", "0,5"].map(parseHundredths)).toEqual([1250, 125000, -1000, 7000, 50]);
  for (const bad of ["", "abc", "1,234", "1.2.3", "99999999"]) expect(parseHundredths(bad)).toBeNull();
  expect([formatHundredths(100), formatHundredths(250)]).toEqual(["1", "2,50"]);
});
it("IBAN : clé vérifiée", () => {
  expect(parseIban("FR76 3000 6000 0112 3456 7890 189")).toBe("FR7630006000011234567890189");
  for (const bad of ["FR76 3000 6000 0112 3456 7890 188", "FR7630006", "", "1234"]) expect(parseIban(bad)).toBeNull();
});
