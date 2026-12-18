import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { flagTight, listWeekRides, parseWeek, weekDays } = await import("./agenda");

const D = "11111111-1111-1111-1111-111111111111";
const NOW = new Date("2026-12-17T16:00:00Z"); // jeudi

beforeEach(() => db.reset());

describe("parseWeek", () => {
  it.each([
    [undefined, "2026-12-14"],
    ["", "2026-12-14"],
    ["2026-02-30", "2026-12-14"],
    ["n'importe quoi", "2026-12-14"],
    ["2026-12-14", "2026-12-14"],
    ["2026-12-16", "2026-12-14"],
    ["2026-12-20", "2026-12-14"],
    ["2027-01-01", "2026-12-28"],
    ["1999-01-04", "2026-12-14"],
  ])("%s → %s", (v, expected) => {
    expect(parseWeek(v, NOW)).toBe(expected);
  });

  it("dimanche soir 23 h 30 à Paris (22 h 30 UTC) : encore la même semaine", () => {
    expect(parseWeek(undefined, new Date("2026-12-20T22:30:00Z"))).toBe("2026-12-14");
  });
});

describe("weekDays", () => {
  it("7 jours, même au passage à l'heure d'été", () => {
    expect(weekDays("2026-03-23")).toEqual(["2026-03-23", "2026-03-24", "2026-03-25", "2026-03-26", "2026-03-27", "2026-03-28", "2026-03-29"]);
    expect(weekDays("2026-12-28").at(-1)).toBe("2027-01-03");
  });
});

const row = {
  id: "b1", reference: "RV-1", pickup_at: "2026-12-18T08:00:00Z", pickup_address: "A", dropoff_address: "B", status: "confirmed",
  total_cents: "7000", client_name: "Jeanne", is_owner: true, share_commission_bp: null, duration_s: 1800,
};

describe("listWeekRides", () => {
  it("bornes de la semaine au fuseau de Paris, sans les annulées, sous la session du chauffeur", async () => {
    db.replies.push([[]]);
    await listWeekRides(D, "2026-12-14");
    const q = db.calls[0]!.queries[0]!;
    expect(db.calls[0]!.userId).toBe(D);
    expect(q.text).toContain("Europe/Paris");
    expect(q.text).toContain("<> 'cancelled'");
    expect(q.values).toContain("2026-12-14");
    expect(q.text).toContain("b.platform");
  });

  it("durée figée et montant net pour le collègue qui roule", async () => {
    db.replies.push([[row, { ...row, id: "b2", is_owner: false, share_commission_bp: 1500, client_name: null, duration_s: null }]]);
    const rides = await listWeekRides(D, "2026-12-14");
    expect(rides[0]).toMatchObject({ id: "b1", totalCents: 7000, durationS: 1800, clientName: "Jeanne" });
    expect(rides[1]).toMatchObject({ id: "b2", isOwner: false, durationS: null, totalCents: 5495 });
  });

  it("semaine mal formée : aucune requête", async () => {
    expect(await listWeekRides(D, "2026-12")).toEqual([]);
    expect(db.calls).toHaveLength(0);
  });
});

const at = (iso: string, id: string, durationS: number | null) => ({ id, pickupAt: new Date(iso), durationS });

describe("flagTight", () => {
  it("course suivante avant fin estimée + 15 min : signalée", () => {
    const t = flagTight([at("2026-12-18T08:00:00Z", "a", 1800), at("2026-12-18T08:40:00Z", "b", 600)]);
    expect([...t]).toEqual(["b"]);
  });

  it("juste assez (fin + 15 min pile) : pas d'alerte", () => {
    expect(flagTight([at("2026-12-18T08:00:00Z", "a", 1800), at("2026-12-18T08:45:00Z", "b", 600)]).size).toBe(0);
  });

  it("durée inconnue : 45 min supposées ; ordre d'entrée indifférent", () => {
    const t = flagTight([at("2026-12-18T09:30:00Z", "b", null), at("2026-12-18T08:40:00Z", "a", null)]);
    expect([...t]).toEqual(["b"]);
  });
});
