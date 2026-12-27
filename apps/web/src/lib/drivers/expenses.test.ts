import { beforeEach, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { addExpense, buildExpenseMonth, buildExpensesCsv, countsIn, ExpenseInputError, listExpenseMonths, removeExpense, stopExpense } = await import("./expenses");

const me = "11111111-1111-4111-8111-111111111111", id = "22222222-2222-4222-8222-222222222222", now = new Date("2026-12-26T10:00:00Z");
const e = (o: Partial<import("./expenses").Expense>) => ({ id, spentOn: "2026-12-05", category: "carburant" as const, cents: 5000, note: null, monthly: false, endsOn: null, hasReceipt: false, ...o });
const good = { id, amount: "45,60", date: "2026-12-26", category: "carburant", note: " Plein ", monthly: false };
beforeEach(() => db.reset());

it("une dépense mensuelle compte de son premier à son dernier mois", () => {
  const m = e({ monthly: true, spentOn: "2026-10-31", endsOn: "2026-11-02" });
  expect(["2026-09", "2026-10", "2026-11", "2026-12"].map((x) => countsIn(m, x))).toEqual([false, true, true, false]);
  expect(countsIn(e({ monthly: true, spentOn: "2026-01-15" }), "2026-12")).toBe(true);
  expect(countsIn(e({}), "2026-11")).toBe(false);
});
it("total du mois : catégories regroupées, plus grosse d'abord, entretien compris", () => {
  const m = buildExpenseMonth("2026-12", [e({}), e({ cents: 2500 }), e({ category: "assurance", cents: 9000, monthly: true, spentOn: "2026-01-01" }), e({ spentOn: "2026-11-30" })], 8000);
  expect(m.byCategory).toEqual([{ category: "assurance", cents: 9000 }, { category: "carburant", cents: 7500 }]);
  expect(m.totalCents).toBe(24500);
});
it("enregistre le montant en centimes pour le chauffeur connecté", async () => {
  await addExpense(me, good, now);
  expect(db.calls[0]).toMatchObject({ userId: me });
  expect(db.calls[0]!.queries[0]!.values).toEqual([id, me, "2026-12-26", "carburant", 4560, "Plein", false]);
});
it("saisies refusées avant la base", async () => {
  for (const [bad, f] of [[{ amount: "" }, "amount"], [{ amount: "-5" }, "amount"], [{ amount: "0" }, "amount"], [{ date: "2026-12-27" }, "date"], [{ date: "2026-02-30" }, "date"], [{ category: "constructor" }, "category"], [{ note: "x".repeat(121) }, "note"], [{ id: "" }, "form"]] as const) {
    await expect(addExpense(me, { ...good, ...bad }, now), JSON.stringify(bad)).rejects.toMatchObject({ field: f });
    await expect(addExpense(me, { ...good, ...bad }, now)).rejects.toBeInstanceOf(ExpenseInputError);
  }
  await removeExpense(me, "x"); await stopExpense(me, "x");
  expect(db.calls).toHaveLength(0);
});
it("lecture : 12 mois en un aller-retour", async () => {
  db.replies.push([[{ id, spent_on: "2026-12-01", category: "peage", amount_cents: 300, note: null, monthly: false, ends_on: null, has_receipt: true }], [{ month: "2026-11", cents: "8000" }]]);
  expect((await listExpenseMonths(me, ["2026-11", "2026-12"])).map((m) => m.totalCents)).toEqual([8000, 300]);
  expect(db.calls).toHaveLength(1);
});
it("CSV : montants à virgule, et une note ne devient jamais une formule", () => {
  const csv = buildExpensesCsv([buildExpenseMonth("2026-12", [e({ note: "=1+1", hasReceipt: true }), e({ note: 'Total "A"; péage' })], 100)]);
  expect(csv.startsWith("\uFEFFMois;")).toBe(true);
  expect(csv).toContain("2026-12;2026-12-05;Carburant ou recharge;50,00;non;'=1+1;oui");
  expect(csv).toContain('"Total ""A""; péage"');
  expect(csv).toContain("Carnet d'entretien des véhicules;1,00");
});
