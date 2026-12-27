import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const owner = vi.fn();
const db = createFakeDb();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner, withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { getPortal, portalUrl, setPortal } = await import("./partner-portal");

const TOKEN = "AbCdEfGhIjKlMnOpQrStUv_-";
const D = "11111111-1111-1111-1111-111111111111";
const P = "33333333-3333-3333-3333-333333333333";
const now = new Date("2026-12-17T22:00:00Z");
const head = {
  partner_name: "Hôtel du Port", partner_code: "ab12cd34", commission_bp: 1200, driver_company: "XCELL CARS", driver_slug: "xcell-cars",
  driver_verified: true, billing_address: "1 rue X, Nantes", siret: "12345678901234",
};

beforeEach(() => { owner.mockReset(); db.reset(); });

describe("portalUrl", () => {
  it("adresse du site + /partenaire/<jeton>", () => expect(portalUrl("https://relais.example/", TOKEN)).toBe(`https://relais.example/partenaire/${TOKEN}`));
});

describe("getPortal", () => {
  it("jeton mal formé : null sans requête", async () => {
    await expect(getPortal("x", undefined, now)).resolves.toBeNull();
    expect(owner).not.toHaveBeenCalled();
  });

  it("jeton inconnu ou fermé : null", async () => {
    owner.mockResolvedValueOnce([]);
    await expect(getPortal(TOKEN, undefined, now)).resolves.toBeNull();
  });

  it("mois en cours par défaut ; commission sur les courses terminées seulement", async () => {
    owner.mockResolvedValueOnce([head]).mockResolvedValueOnce([
      { pickup_at: "2026-12-05T09:00:00Z", reference: "RV-1", status: "completed", total_cents: "7000", commission_bp: 1200 },
      { pickup_at: "2026-12-20T09:00:00Z", reference: "RV-2", status: "confirmed", total_cents: "5000", commission_bp: 1000 },
    ]);
    const p = await getPortal(TOKEN, undefined, now);
    expect(owner.mock.calls[1]!.slice(1)).toEqual([TOKEN, "2026-12-01"]);
    expect(p).toEqual({
      month: "2026-12",
      partner: { name: "Hôtel du Port", code: "ab12cd34", commissionBp: 1200 },
      driver: { company: "XCELL CARS", slug: "xcell-cars", verified: true, address: "1 rue X, Nantes", siret: "12345678901234" },
      rides: [
        { pickupAt: new Date("2026-12-05T09:00:00Z"), reference: "RV-1", status: "completed", totalCents: 7000, commissionBp: 1200, commissionCents: 840, completed: true },
        { pickupAt: new Date("2026-12-20T09:00:00Z"), reference: "RV-2", status: "confirmed", totalCents: 5000, commissionBp: 1000, commissionCents: 500, completed: false },
      ],
      totals: { rides: 1, revenueCents: 7000, commissionCents: 840, upcoming: 1 },
    });
  });

  it("mois demandé ; un mois futur revient au mois en cours", async () => {
    owner.mockResolvedValueOnce([head]).mockResolvedValueOnce([]);
    await getPortal(TOKEN, "2026-10", now);
    expect(owner.mock.calls[1]!.slice(1)).toEqual([TOKEN, "2026-10-01"]);
    owner.mockResolvedValueOnce([head]).mockResolvedValueOnce([]);
    await expect(getPortal(TOKEN, "2027-05", now)).resolves.toMatchObject({ month: "2026-12" });
  });
});

describe("setPortal", () => {
  it("identifiant invalide : null sans requête", async () => {
    await expect(setPortal(D, "x", true)).resolves.toBeNull();
    expect(db.calls).toHaveLength(0);
  });

  it("ouvre : renvoie le jeton ; ferme : null", async () => {
    db.replies.push([[{ token: TOKEN }]]);
    await expect(setPortal(D, P, true)).resolves.toBe(TOKEN);
    expect(db.calls[0]!.queries[0]!.values).toEqual([P, true]);
    db.replies.push([[{ token: null }]]);
    await expect(setPortal(D, P, false)).resolves.toBeNull();
  });
});
