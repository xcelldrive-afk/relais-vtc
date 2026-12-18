import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { getDashboard } = await import("./dashboard");

const D = "11111111-1111-1111-1111-111111111111";
const NOW = new Date("2026-12-17T22:45:00Z"); // 23 h 45 à Paris

beforeEach(() => db.reset());

const empty = () => [[], [{ pending: "0", quotes: "0" }], [{ rides: "0", invoiced: null }], [{ tariff: false, billing: false, vehicle: false, feed: false }]];

describe("getDashboard", () => {
  it("une seule transaction sous la session du chauffeur ; jour et mois de Paris", async () => {
    db.replies.push(empty());
    await getDashboard(D, NOW);
    expect(db.calls).toHaveLength(1);
    expect(db.calls[0]!.userId).toBe(D);
    const [today, , month] = db.calls[0]!.queries;
    expect(today!.values).toContain("2026-12-17");
    expect(today!.text).toContain("Europe/Paris");
    expect(today!.text).toContain("<> 'cancelled'");
    expect(today!.text).toContain("b.platform");
    expect(month!.values).toContain("2026-12-01");
  });

  it("à minuit passé à Paris (23 h 30 UTC le 31/12), c'est déjà le 1er janvier", async () => {
    db.replies.push(empty());
    await getDashboard(D, new Date("2026-12-31T23:30:00Z"));
    expect(db.calls[0]!.queries[0]!.values).toContain("2027-01-01");
    expect(db.calls[0]!.queries[2]!.values).toContain("2027-01-01");
  });

  it("demandes : seulement celles à venir", async () => {
    db.replies.push(empty());
    await getDashboard(D, NOW);
    const q = db.calls[0]!.queries[1]!;
    expect(q.text).toContain("'draft'");
    expect(q.text).toContain("pickup_at >");
    expect(q.values).toContain(NOW.toISOString());
  });

  it("chauffeur tout neuf : zéros et tout à faire", async () => {
    db.replies.push(empty());
    expect(await getDashboard(D, NOW)).toEqual({
      today: [], pendingRequests: 0, openQuotes: 0, month: { rides: 0, invoicedCents: 0 },
      setup: { tariff: false, billing: false, vehicle: false, feed: false },
    });
  });

  it("convertit les lignes", async () => {
    db.replies.push([
      [{ id: "b1", reference: "RV-1", pickup_at: "2026-12-17T22:30:00Z", pickup_address: "A", dropoff_address: "B", status: "confirmed",
         total_cents: "7000", client_name: "Jeanne", is_owner: true, share_commission_bp: null, duration_s: 900 }],
      [{ pending: "2", quotes: "1" }],
      [{ rides: "5", invoiced: "35000" }],
      [{ tariff: true, billing: true, vehicle: true, feed: false }],
    ]);
    const d = await getDashboard(D, NOW);
    expect(d.today).toHaveLength(1);
    expect(d.today[0]).toMatchObject({ id: "b1", totalCents: 7000, durationS: 900 });
    expect(d).toMatchObject({ pendingRequests: 2, openQuotes: 1, month: { rides: 5, invoicedCents: 35000 }, setup: { tariff: true, feed: false } });
  });
});
