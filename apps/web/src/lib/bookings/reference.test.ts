import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";
const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args) }));
const { normalizeBookingReference, findDriverBookingByReference, findAdminWebBookingByReference } = await import("./reference");
const ID = "11111111-1111-1111-1111-111111111111";
beforeEach(() => db.reset());
describe("recherche de référence exacte", () => {
  it.each(["RV-2612-000042", " rv-2612-000042 "])("normalise %s", value => expect(normalizeBookingReference(value)).toBe("RV-2612-000042"));
  it.each([undefined, ["RV-2612-000042"], "RV-2612-%", "RV-2612-000042 OR TRUE", "a".repeat(80)])("refuse %j", value => expect(normalizeBookingReference(value)).toBeNull());
  it("retrouve le dossier chauffeur sans filtre de date ni statut, sous RLS", async () => {
    db.replies.push([[{id: "course-1"}]]);
    expect(await findDriverBookingByReference(ID, "rv-2612-000042")).toBe("course-1");
    expect(db.calls[0]?.userId).toBe(ID);
    const sql = db.calls[0]!.queries[0]!;
    expect(sql.text).toContain("owner_driver_id");
    expect(sql.text).toContain("assigned_driver_id");
    expect(sql.text).not.toContain("pickup_at");
    expect(sql.values).toContain("RV-2612-000042");
  });
  it("ne lance pas de requête pour une référence invalide", async () => {
    expect(await findDriverBookingByReference(ID, "%")).toBeNull();
    expect(await findAdminWebBookingByReference(ID, "%")).toBeNull();
    expect(db.calls).toHaveLength(0);
  });
  it("ne trouve aucune course non accessible", async () => {
    db.replies.push([[]]);
    expect(await findDriverBookingByReference(ID, "RV-2612-000042")).toBeNull();
  });
  it("lit le résultat minimal administrateur sans tracking token", async () => {
    db.replies.push([[{ data: { reference: "RV-2612-000042", pickup_at: "2026-12-24T10:00:00Z", status: "cancelled", owner: "Fictif", carrier: null } }]]);
    expect(await findAdminWebBookingByReference(ID, "RV-2612-000042")).toEqual({ reference: "RV-2612-000042", pickupAt: new Date("2026-12-24T10:00:00Z"), status: "cancelled", owner: "Fictif", carrier: null });
    expect(db.calls[0]!.userId).toBe(ID);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.admin_public_reservation_by_reference");
  });
  it("renvoie null sans faux résultat", async () => {
    db.replies.push([[{ data: null }]]);
    expect(await findAdminWebBookingByReference(ID, "RV-2612-000042")).toBeNull();
  });
  it("ne cache pas une panne SQL derrière un dossier absent", async () => {
    db.replies.push([[]]);
    await expect(findAdminWebBookingByReference(ID, "RV-2612-000042")).rejects.toThrow();
  });
});
