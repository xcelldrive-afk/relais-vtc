import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args) }));
const { getAdminReservations, reservationFilter, reservationPage } = await import("./admin-reservations");
const ADMIN = "11111111-1111-1111-1111-111111111111";

beforeEach(() => db.reset());

describe("suivi des réservations web", () => {
  it.each([undefined, "autre", ["en-cours"]])("normalise un filtre non prévu (%j)", (filter) => {
    expect(reservationFilter(filter)).toBe("attente");
  });
  it.each(["-1", "3e2", "0", "9999999", ["2"]])("normalise une page non prévue (%j)", (page) => {
    expect(reservationPage(page)).toBe(1);
  });
  it("injecte uniquement les paramètres reconnus et conserve la session admin", async () => {
    db.replies.push([[{ data: { counts: { attente: 6, confirmees: 1, "en-cours": 3, cloturees: 0 }, items: [
      { reference: "RV-26", pickup_at: "2026-12-21T11:00:00Z", status: "en_route", owner: "Test", carrier: "Relais test" },
    ] } }]]);
    const result = await getAdminReservations(ADMIN, "en-cours", 2);
    expect(db.calls[0]?.userId).toBe(ADMIN);
    expect(db.calls[0]?.queries[0]?.text).toContain("app.admin_public_reservations");
    expect(db.calls[0]?.queries[0]?.values).toEqual(["en-cours", 2]);
    expect(result.items[0]).toMatchObject({ reference: "RV-26", pickupAt: new Date("2026-12-21T11:00:00Z"), carrier: "Relais test" });
    expect(result.counts["en-cours"]).toBe(3);
  });
  it("échoue clairement si la requête ne renvoie pas son objet", async () => {
    db.replies.push([[]]);
    await expect(getAdminReservations(ADMIN)).rejects.toThrow("Vue des réservations indisponible");
  });
});
