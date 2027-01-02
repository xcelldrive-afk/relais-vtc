import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { buildClientStatementPdf, clientStatementCsv, clientStatementLayout, getClientStatement, statementTotals } = await import("./client-statement");

const D = "11111111-1111-4111-8111-111111111111", C = "22222222-2222-4222-8222-222222222222";
const who = { full_name: "Paul Fictif", company: "Hôtel Fictif", company_name: "Relais Test", billing_address: "1 rue de Test\n44000 Nantes", siret: "12345678900011" };
const ride = { booking_id: C, reference: "RV-1", status: "completed", pickup_at: "2026-12-03T10:00:00Z", pickup_address: "Gare", dropoff_address: "Aéroport", passenger: "Paul Fictif", due_cents: "5000", left_cents: "5000", invoice_number: "F-1", noted: false, method: null, paid_on: null };
const load = async (rides: object[], extras: object[] = []) => { db.replies.push([[who], rides, extras]); return (await getClientStatement(D, C, "2026-12", new Date("2026-12-27T10:00:00Z")))!; };
const all = (s: Parameters<typeof clientStatementLayout>[0]) => clientStatementLayout(s).flatMap((x) => x.lines).join("\n");
beforeEach(() => db.reset());

describe("relevé d'un client", () => {
  it("client absent du fichier ou identifiant illisible : rien", async () => {
    db.replies.push([[], [], []]);
    expect(await getClientStatement(D, C, "2026-12")).toBeNull();
    expect(await getClientStatement(D, "x", "2026-12")).toBeNull();
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0]).toMatchObject({ userId: D });
  });
  it("règlement jamais noté : le client ne lit pas qu'il doit la course", async () => {
    const s = await load([ride]);
    expect(statementTotals(s)).toEqual({ cents: 5000, dueCents: 0, unknown: 1 });
    expect(all(s)).not.toMatch(/régl/);
    expect(all(s)).toContain("facture F-1");
    expect(all(s)).toContain("chaque course a la sienne");
    expect(all(await load([{ ...ride, invoice_number: null }]))).not.toContain("chaque course a la sienne");
  });
  it("réglée, à régler, avoir : totaux et textes justes", async () => {
    const s = await load([{ ...ride, left_cents: "0", noted: true, method: "virement", paid_on: "2026-12-05" }, { ...ride, reference: "RV-2", noted: true, status: "no_show", due_cents: "3750", left_cents: "3750", passenger: "Mme Invitée" }],
      [{ id: D, kind: "avoir", number: "A-1", issued_at: "2026-12-10T10:00:00Z", ttc_cents: "-1000", paid_on: null }]);
    expect(statementTotals(s)).toEqual({ cents: 7750, dueCents: 3750, unknown: 0 });
    const t = all(s);
    expect(t).toMatch(/réglée le 05\/12\/2026 \(virement\)/);
    expect(t).toMatch(/RV-2, Mme Invitée : .*Client absent.*à régler/);
    expect(t).toContain("avoir A-1");
    expect(t).toContain("Ce n'est pas une facture");
  });
  it("PDF lisible et CSV pour tableur, formule neutralisée", async () => {
    const s = await load([{ ...ride, pickup_address: "=1+1" }]);
    expect(Buffer.from(await buildClientStatementPdf(s)).subarray(0, 4).toString()).toBe("%PDF");
    const csv = clientStatementCsv(s);
    expect(csv).toContain("'=1+1");
    expect(csv).toContain("Total;;;;;;50,00;;");
  });
});
