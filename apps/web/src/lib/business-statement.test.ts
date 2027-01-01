import { describe, expect, it, vi } from "vitest";

const rows = vi.hoisted(() => ({ name: [{ name: "Société Exemple" }] as { name: string }[] }));
vi.mock("@/lib/db", () => ({ withUser: async () => [rows.name, [
  { reference: "RV-1", status: "completed", pickup_at: "2026-12-03T08:00:00Z", pickup_address: "Gare", dropoff_address: "Aéroport", traveller: "=Voyageur", center_code: "RH", center_label: "Ressources humaines", due_cents: "4500", invoice_number: "FA-1", tracking_token: "t1" },
  { reference: "RV-2", status: "no_show", pickup_at: "2026-12-31T23:30:00Z", pickup_address: "Gare", dropoff_address: "Siège", traveller: null, center_code: "DIR", center_label: "Direction", due_cents: "3000", invoice_number: null, tracking_token: "t2" },
]] }));
import { buildBusinessStatementPdf, businessStatementCsv, businessStatementLayout, byCenter, getBusinessStatement, scopeBusinessStatement, statementTotal } from "./business-statement";

describe("relevé mensuel d'une société", () => {
  it("additionne par centre de coûts, sans écart avec le total", async () => {
    const s = (await getBusinessStatement("u", "o", "2026-12"))!;
    expect(byCenter(s.rides).map((c) => [c.code, c.rides, c.cents])).toEqual([["DIR", 1, 3000], ["RH", 1, 4500]]);
    expect(byCenter(s.rides).reduce((n, c) => n + c.cents, 0)).toBe(statementTotal(s.rides));
    const text = businessStatementLayout(s).flatMap((x) => x.lines).join("\n");
    expect(text).toContain("Voyageur absent"); expect(text).toContain("facture FA-1"); expect(text).toContain("Ce n'est pas une facture");
  });
  it("donne un CSV lisible par Excel, sans formule piégée", async () => {
    const csv = businessStatementCsv((await getBusinessStatement("u", "o", "2026-12"))!);
    expect(csv).toContain("45,00"); expect(csv).toMatch(/Total;.*75,00/); expect(csv).not.toMatch(/;=Voyageur/);
  });
  it("restreint les sections PDF de synthèse au centre demandé", async () => {
    const s = (await getBusinessStatement("u","o","2026-12"))!;
    const scoped = scopeBusinessStatement(s,"RH");
    expect(scoped.kind).toBe("ok");
    if (scoped.kind !== "ok") throw Error("Centre attendu");
    const text = businessStatementLayout(scoped.statement,"synthese").flatMap(x=>x.lines).join("\n");
    expect(text).toContain("Centre : RH");
    expect(text).toContain("Ressources humaines");
    for (const secret of ["=Voyageur","Gare","Aéroport","RV-1","FA-1","Direction"]) expect(text).not.toContain(secret);
    expect(statementTotal(scoped.statement.rides)).toBe(4500);
    expect(statementTotal(s.rides)).toBe(7500);
  });
  it("produit un PDF, et rien pour qui n'est pas référent", async () => {
    const s = (await getBusinessStatement("u", "o", "2026-12"))!;
    expect(Buffer.from(await buildBusinessStatementPdf(s)).subarray(0, 5).toString()).toBe("%PDF-");
    rows.name = [];
    expect(await getBusinessStatement("u", "o", "2026-12")).toBeNull();
  });
});
