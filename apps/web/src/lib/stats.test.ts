import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { buildMonthlyStats, getMonthlyStats, lastMonths } = await import("./stats");

const ME = "11111111-1111-1111-1111-111111111111";
const COL = "22222222-2222-2222-2222-222222222222";
const now = new Date("2026-12-18T09:00:00Z");

describe("lastMonths", () => {
  it("12 mois jusqu'au mois en cours (heure de Paris), du plus ancien au plus récent", () => {
    const m = lastMonths(now);
    expect(m).toHaveLength(12);
    expect(m[0]).toBe("2026-01");
    expect(m[11]).toBe("2026-12");
  });

  it("31 décembre 23:30 à Paris : déjà janvier en UTC, toujours décembre", () => {
    expect(lastMonths(new Date("2026-12-31T22:30:00Z"))[11]).toBe("2026-12");
    expect(lastMonths(new Date("2026-12-31T23:30:00Z"))[11]).toBe("2027-01");
  });
});

describe("buildMonthlyStats", () => {
  const months = ["2026-11", "2026-12"];
  it("courses faites, facturé, commissions de partage et commissions dues aux partenaires", () => {
    const rides = [
      // novembre : course à moi, roulée par moi, apportée par un partenaire à 10 %
      { month: "2026-11", ownerId: ME, assignedId: null, totalCents: 5000, shareBp: null, partnerBp: 1000 },
      // décembre : course à moi partagée à un collègue à 15 % (exemple de référence)
      { month: "2026-12", ownerId: ME, assignedId: COL, totalCents: 7000, shareBp: 1500, partnerBp: null },
      // décembre : course d'un collègue roulée par moi
      { month: "2026-12", ownerId: COL, assignedId: ME, totalCents: 4000, shareBp: 1000, partnerBp: 1200 },
      // mois hors période : ignoré
      { month: "2025-12", ownerId: ME, assignedId: null, totalCents: 9999, shareBp: null, partnerBp: null },
    ];
    const invoices = [{ month: "2026-11", cents: 5000 }, { month: "2026-12", cents: 3300 }];
    expect(buildMonthlyStats(ME, months, rides, invoices)).toEqual([
      { month: "2026-11", ridesDriven: 1, invoicedCents: 5000, sharedOut: 0, shareCommissionCents: 0, partnerCommissionCents: 500 },
      { month: "2026-12", ridesDriven: 1, invoicedCents: 3300, sharedOut: 1, shareCommissionCents: 1031, partnerCommissionCents: 0 },
    ]);
  });

  it("mois vide : zéros", () => {
    expect(buildMonthlyStats(ME, ["2026-10"], [], [])).toEqual([
      { month: "2026-10", ridesDriven: 0, invoicedCents: 0, sharedOut: 0, shareCommissionCents: 0, partnerCommissionCents: 0 },
    ]);
  });

  it("montant trop faible pour la répartition : commission 0 au lieu d'une erreur", () => {
    const [s] = buildMonthlyStats(ME, ["2026-12"], [{ month: "2026-12", ownerId: ME, assignedId: COL, totalCents: 20, shareBp: 1000, partnerBp: null }], []);
    expect(s!.shareCommissionCents).toBe(0);
    expect(s!.sharedOut).toBe(1);
  });
});

describe("getMonthlyStats", () => {
  beforeEach(() => db.reset());
  it("lit les courses terminées et les factures depuis le 1er du premier mois", async () => {
    db.replies.push([
      [{ month: "2026-12", owner_driver_id: ME, assigned_driver_id: null, total_cents: "5000", share_bp: null, partner_bp: null }],
      [{ month: "2026-12", cents: "5000" }],
    ]);
    const s = await getMonthlyStats(ME, now);
    expect(s).toHaveLength(12);
    expect(s[11]).toEqual({ month: "2026-12", ridesDriven: 1, invoicedCents: 5000, sharedOut: 0, shareCommissionCents: 0, partnerCommissionCents: 0 });
    const q = db.calls[0]!.queries;
    expect(q[0]!.text).toContain("status = 'completed'");
    expect(q[0]!.values).toContain("2026-01-01");
    expect(q[1]!.text).toContain("kind = 'facture'");
  });
});
