import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const getSession = vi.fn();
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({ getSession }) }));
const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));

const { NotSignedInError } = await import("./auth");
const { isAdmin, listDriversForAdmin, NotAdminError, requireAdminId, setDriverStatus } = await import("./admin");

const ADMIN = "11111111-1111-1111-1111-111111111111";
const DRIVER = "22222222-2222-2222-2222-222222222222";
const user = { id: ADMIN, name: "Mehdi", email: "a@b.fr", emailVerified: true };

beforeEach(() => {
  getSession.mockReset();
  db.reset();
});

describe("requireAdminId", () => {
  it("sans session : NotSignedInError, aucune requête", async () => {
    getSession.mockResolvedValue({ data: null, error: null });
    await expect(requireAdminId()).rejects.toBeInstanceOf(NotSignedInError);
    expect(db.calls).toHaveLength(0);
  });

  it("compte non administrateur : NotAdminError", async () => {
    getSession.mockResolvedValue({ data: { user }, error: null });
    db.replies.push([[{ admin: false }]]);
    await expect(requireAdminId()).rejects.toBeInstanceOf(NotAdminError);
  });

  it("administrateur : son identifiant, vérifié par app.is_admin() avec sa session", async () => {
    getSession.mockResolvedValue({ data: { user }, error: null });
    db.replies.push([[{ admin: true }]]);
    await expect(requireAdminId()).resolves.toBe(ADMIN);
    expect(db.calls[0]!.userId).toBe(ADMIN);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.is_admin()");
  });
});

describe("isAdmin", () => {
  it("vrai pour un administrateur, vérifié avec sa session", async () => {
    db.replies.push([[{ admin: true }]]);
    await expect(isAdmin(ADMIN)).resolves.toBe(true);
    expect(db.calls[0]!.userId).toBe(ADMIN);
  });

  it("faux pour un chauffeur", async () => {
    db.replies.push([[{ admin: false }]]);
    await expect(isAdmin(DRIVER)).resolves.toBe(false);
  });
});

describe("listDriversForAdmin", () => {
  it("convertit les lignes et filtre par statut", async () => {
    db.replies.push([
      [{ id: DRIVER, display_name: "Ali B.", email: "ali@x.fr", phone: "+33600000000", company_name: "AB VTC", siret: "12345678900011", city: "Nantes", status: "pending", created_at: "2026-12-10T09:00:00Z" }],
    ]);
    const list = await listDriversForAdmin(ADMIN, "pending");
    expect(list).toEqual([
      { id: DRIVER, name: "Ali B.", email: "ali@x.fr", phone: "+33600000000", company: "AB VTC", siret: "12345678900011", city: "Nantes", status: "pending", createdAt: new Date("2026-12-10T09:00:00Z") },
    ]);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.admin_list_drivers(");
    expect(db.calls[0]!.queries[0]!.values).toEqual(["pending"]);
  });

  it("filtre inconnu : tous les chauffeurs (NULL)", async () => {
    await listDriversForAdmin(ADMIN, "n'importe quoi");
    expect(db.calls[0]!.queries[0]!.values).toEqual([null]);
  });
});

describe("setDriverStatus", () => {
  it("appelle app.admin_set_driver_status avec la note", async () => {
    await setDriverStatus(ADMIN, DRIVER, "verified", "Carte VTC vue");
    expect(db.calls[0]!.userId).toBe(ADMIN);
    expect(db.calls[0]!.queries[0]!.text).toContain("app.admin_set_driver_status(");
    expect(db.calls[0]!.queries[0]!.values).toEqual([DRIVER, "verified", "Carte VTC vue"]);
  });

  it("note vide : NULL", async () => {
    await setDriverStatus(ADMIN, DRIVER, "suspended", "  ");
    expect(db.calls[0]!.queries[0]!.values).toEqual([DRIVER, "suspended", null]);
  });

  it("statut inconnu : refus sans requête", async () => {
    await expect(setDriverStatus(ADMIN, DRIVER, "banni")).rejects.toThrow("Statut inconnu");
    expect(db.calls).toHaveLength(0);
  });

  it("identifiant de chauffeur invalide : refus sans requête", async () => {
    await expect(setDriverStatus(ADMIN, "abc", "verified")).rejects.toThrow("Chauffeur inconnu");
    expect(db.calls).toHaveLength(0);
  });
});
