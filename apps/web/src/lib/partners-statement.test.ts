import { describe, expect, it } from "vitest";
import { buildStatementPdf, statementCsv, statementLayout, type StatementData } from "./partners-statement";

const data: StatementData = {
  driver: { name: "XCELL Cars", address: "1 rue de Test, 44000 Nantes", siret: "12345678900011" },
  partner: { name: "Hôtel du Port", code: "ab12cd34" },
  month: "2026-12",
  issuedAt: new Date("2026-12-31T10:00:00Z"),
  rides: [
    { pickupAt: new Date("2026-12-05T09:00:00Z"), reference: "RV-2612-000001", totalCents: 7000, commissionBp: 1000, commissionCents: 700 },
    { pickupAt: new Date("2026-12-20T09:00:00Z"), reference: "RV-2612-000002", totalCents: 5000, commissionBp: 1250, commissionCents: 625 },
  ],
};
const text = (d: StatementData) => statementLayout(d).flatMap((s) => [s.heading ?? "", ...s.lines]).join("\n").replace(/\u202f|\u00a0/g, " ");

describe("statementLayout", () => {
  it("titre, période, émetteur, lignes, total, mention", () => {
    const t = text(data);
    expect(t).toContain("Relevé de commissions");
    expect(t).toContain("Hôtel du Port");
    expect(t).toContain("décembre 2026");
    expect(t).toContain("XCELL Cars");
    expect(t).toContain("SIRET 12345678900011");
    expect(t).toContain("05/12/2026 · RV-2612-000001 · 70,00 € TTC · 10 % · commission 7,00 €");
    expect(t).toContain("20/12/2026 · RV-2612-000002 · 50,00 € TTC · 12,5 % · commission 6,25 €");
    expect(t).toContain("Commission due : 13,25 €");
    expect(t).toContain("ce n'est pas une facture");
  });

  it("aucun nom ni téléphone de client", () => {
    expect(text(data)).not.toMatch(/client\s*:/i);
  });

  it("mois sans course ; adresse manquante signalée", () => {
    const t = text({ ...data, rides: [], driver: { ...data.driver, address: null, siret: null } });
    expect(t).toContain("Aucune course terminée sur la période.");
    expect(t).toContain("Commission due : 0,00 €");
    expect(t).toContain("Adresse à compléter");
  });
});

describe("buildStatementPdf", () => {
  it("PDF valide, même avec des caractères hors police", async () => {
    const bytes = await buildStatementPdf({ ...data, partner: { name: "Kraków 🏨 Hôtel", code: "ab12cd34" } });
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  });
});

describe("statementCsv", () => {
  it("BOM, « ; », virgule décimale, total ; formule neutralisée", () => {
    const csv = statementCsv({ ...data, partner: { name: "=HACK", code: "ab12cd34" } });
    const lines = csv.split("\r\n");
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(lines[0]).toBe("\uFEFFDate;Référence;Montant TTC;Taux;Commission");
    expect(lines[1]).toBe("05/12/2026;RV-2612-000001;70,00;10 %;7,00");
    expect(lines[3]).toBe("Total;;120,00;;13,25");
    expect(csv).not.toContain("=HACK");
  });
});
