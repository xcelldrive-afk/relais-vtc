import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { buildMonthlyStats, buildOrigins, getMonthlyStats, getOrigins, lastMonths } = await import("./stats");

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

describe("buildOrigins", () => {
  const me = "me";
  it("répartit mes courses terminées par origine, dans un ordre fixe, sans origine vide", () => {
    const rows = [
      { ownerId: me, source: "own", fromPartner: false, totalCents: 5000 },
      { ownerId: me, source: "own", fromPartner: false, totalCents: 3000 },
      { ownerId: me, source: "own", channel: "page", fromPartner: false, totalCents: 4000 },
      { ownerId: me, source: "own", channel: "qr", fromPartner: false, totalCents: 3500 },
      { ownerId: me, source: "public", fromPartner: true, totalCents: 6000 },
      { ownerId: me, source: "platform", fromPartner: false, totalCents: 4250 },
      { ownerId: me, source: "assistance", fromPartner: false, totalCents: 8000 },
      { ownerId: "autre", source: "own", fromPartner: false, totalCents: 7000 },
    ];
    expect(buildOrigins(me, rows)).toEqual([
      { key: "own", label: "Mes clients", rides: 2, cents: 8000 },
      { key: "page", label: "Ma page de réservation", rides: 1, cents: 4000 },
      { key: "qr", label: "QR code (cartes de visite)", rides: 1, cents: 3500 },
      { key: "partner", label: "Partenaires apporteurs", rides: 1, cents: 6000 },
      { key: "platform", label: "Plateformes", rides: 1, cents: 4250 },
      { key: "assistance", label: "Sociétés d'assistance", rides: 1, cents: 8000 },
      { key: "colleague", label: "Courses de collègues", rides: 1, cents: 7000 },
    ]);
  });
  it("aucune course : liste vide", () => expect(buildOrigins(me, [])).toEqual([]));
});

describe("getOrigins", () => {
  beforeEach(() => db.reset());
  it("lit les courses terminées des 12 derniers mois, roulées ou détenues", async () => {
    db.replies.push([[{ owner_driver_id: "d1", source: "own", channel: "page", from_partner: false, total_cents: "4000" }]]);
    await expect(getOrigins("d1", new Date("2026-12-18T10:00:00Z"))).resolves.toEqual([{ key: "page", label: "Ma page de réservation", rides: 1, cents: 4000 }]);
    const q = db.calls[0]!.queries[0]!;
    expect(q.text).toContain("b.status = 'completed'");
    expect(q.text).toContain("partner_id IS NOT NULL");
    expect(q.text).toContain("b.channel");
    expect(q.values).toContain("2026-01-01");
  });
});
