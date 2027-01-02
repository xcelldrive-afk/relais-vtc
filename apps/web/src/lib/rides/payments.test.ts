import { beforeEach, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { byMethod, getRidePayment, listRidePayments, reminderText, RidePaymentError, setRidePayment, sumLeft } = await import("./payments");

const me = "11111111-1111-4111-8111-111111111111", id = "22222222-2222-4222-8222-222222222222", now = new Date("2026-12-26T23:30:00Z");
const row = (o: Record<string, unknown>) => ({ booking_id: id, reference: "RV-2612-000001", pickup_at: "2026-12-05T09:00:00Z", client_name: "Client Fictif", client_phone: null, client_email: null, tracking_token: null, left_cents: "5000", noted: false, method: null, paid_on: null, ...o });
beforeEach(() => db.reset());

it("sans réponse, une course est à noter, jamais à encaisser", async () => {
  db.replies.push([[row({}), row({ noted: true, left_cents: "3000" }), row({ noted: true, method: "carte", paid_on: "2026-12-06" }), row({ noted: true, method: "especes", paid_on: "2026-12-07", left_cents: "1000" })]]);
  const p = await listRidePayments(me);
  expect([p.due.length, p.toNote.length, p.paid.length]).toEqual([1, 1, 2]);
  expect(sumLeft(p.due)).toBe(3000);
  expect(byMethod(p.paid)).toEqual([{ method: "carte", cents: 5000, rides: 1 }, { method: "especes", cents: 1000, rides: 1 }]);
  expect(db.calls[0]).toMatchObject({ userId: me });
});
it("règlement du jour : date de Paris ; « pas encore » : moyen et date vides", async () => {
  await setRidePayment(me, id, "especes", "", now);
  await setRidePayment(me, id, "", "2026-12-20", now);
  expect(db.calls[0]!.queries[0]!.values).toEqual([id, "especes", "2026-12-27"]);
  expect(db.calls[1]!.queries[0]!.values).toEqual([id, null, null]);
});
it("saisies refusées avant la base", async () => {
  for (const [b, m, d, reason] of [["x", "carte", "", "not_found"], [id, "constructor", "", "invalid"], [id, "carte", "26/12/2026", "invalid"]] as const) {
    await expect(setRidePayment(me, b, m, d, now)).rejects.toMatchObject({ reason });
    await expect(setRidePayment(me, b, m, d, now)).rejects.toBeInstanceOf(RidePaymentError);
  }
  expect(await getRidePayment(me, "x")).toBeNull();
  expect(db.calls).toHaveLength(0);
});
it("relance : montant, date et facture, sans lien quand elle n'est pas prête", () => {
  const r = { pickupAt: new Date("2026-12-05T09:00:00Z"), leftCents: 5000, reference: "RV-2612-000001" };
  expect(reminderText(r, "https://exemple.test/suivi/x")).toMatch(/5 décembre.*50,00.*RV-2612-000001.*Votre facture : https:\/\/exemple\.test\/suivi\/x/);
  expect(reminderText(r, null)).not.toContain("facture");
});
