import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const create = vi.fn(), route = vi.fn();
vi.mock("@/lib/bookings/create-booking", async (orig) => ({ ...(await orig<typeof import("@/lib/bookings/create-booking")>()), createBooking: (...a: unknown[]) => create(...a) }));
vi.mock("@/lib/bookings/price", async (orig) => ({ ...(await orig<typeof import("@/lib/bookings/price")>()), priceRide: async () => ({ route: { durationS: 1800 } }) }));
vi.mock("@/lib/route", async (orig) => ({ ...(await orig<typeof import("@/lib/route")>()), computeRoute: (...a: unknown[]) => route(...a) }));
const { createSeries } = await import("./series");
const { getMyGroup, shareable } = await import("./groups");
const { groupError, groupPrice, minVehicles, spread } = await import("./group-split");

const D = "11111111-1111-1111-1111-111111111111", SUB = "5b1d7c1e-3f0a-4c1e-9d6a-2b3c4d5e6f70";
const base = {
  submissionId: SUB, pickup: { label: "Aéroport", lon: -1.6, lat: 47.15 }, dropoff: { label: "Hôtel", lon: -1.55, lat: 47.21 }, pickupAt: "2027-03-22T08:00",
  passengers: 1, luggage: 1, vehicleCategory: "van", options: { child_seat: 1 }, notes: "Vol AF 7731", client: { fullName: "Agence Fictive" }, mode: "quote", group: { people: 30, luggage: 21, vehicles: 4 },
};
type Sent = { submissionId: string; passengers: number; luggage: number; options: object; notes: string; client: object; pickup: object; pickupAt: string };
const sent = () => create.mock.calls.map((c) => c[1] as Sent);
beforeEach(() => { db.reset(); let n = 0; create.mockReset().mockImplementation(async () => ({ bookingId: `b${n++}` })); route.mockReset().mockImplementation(async () => ({ distanceM: 9000, durationS: 900, source: "ign" })); });

describe("répartition", () => {
  it("au plus juste, sans perdre personne", () => {
    expect(spread(30, 4)).toEqual([8, 8, 7, 7]); expect(spread(9, 2)).toEqual([5, 4]); expect(spread(2, 4)).toEqual([1, 1, 0, 0]);
    for (const n of [9, 17, 33, 80]) expect(spread(n, 10).reduce((a, b) => a + b)).toBe(n);
  });
  it("assez de véhicules, selon leur taille", () => { expect(minVehicles(30, "van")).toBe(4); expect(minVehicles(30, "berline")).toBe(8); expect(minVehicles(3, "van")).toBe(2); });
  it.each([[{ people: 1, luggage: 0, vehicles: 2 }, "people"], [{ people: 81, luggage: 0, vehicles: 10 }, "people"], [{ people: 30, luggage: 0, vehicles: 3 }, "vehicles"], [{ people: 30, luggage: 0, vehicles: 11 }, "vehicles"], [{ people: 2, luggage: 0, vehicles: 3 }, "vehicles"], [{ people: 30, luggage: 49, vehicles: 4 }, "luggage"], [{ people: 30, luggage: 48, vehicles: 4 }, null]] as const)("%j → %s", (g, bad) => expect(groupError(g, "van")).toBe(bad));
  it("prix : les options ne sont comptées qu'une fois", () => {
    expect(groupPrice({ totalCents: 6000, lines: [] }, 6000, 4)).toEqual({ totalCents: 24000, lines: [{ label: "4 véhicules, même prix chacun", cents: 24000 }] });
    const p = groupPrice({ totalCents: 6500, lines: [{ label: "Trajet", cents: 6000 }, { label: "Siège enfant", cents: 500 }] }, 6000, 4);
    expect(p.totalCents).toBe(24500); expect(p.lines.reduce((s, l) => s + l.cents, 0)).toBe(24500); expect(p.lines[2]!.label).toBe("Véhicules 2 à 4");
  });
});

describe("enregistrement", () => {
  it("une course par véhicule, un seul itinéraire, puis réunies", async () => {
    db.replies.push([[{ client_id: "c1" }]], [[]]);
    await expect(createSeries(D, base)).resolves.toEqual({ first: "b0", count: 1, legs: 1, vehicles: 4 });
    expect(sent().map((x) => x.passengers)).toEqual([8, 8, 7, 7]); expect(sent().map((x) => x.luggage)).toEqual([6, 5, 5, 5]);
    expect(sent().map((x) => Object.keys(x.options).length)).toEqual([1, 0, 0, 0]);
    expect(sent()[1]).toMatchObject({ notes: "Groupe de 30 personnes, véhicule 2 sur 4. Vol AF 7731", client: { id: "c1" }, mode: "quote" }); expect(sent()[1]).not.toHaveProperty("group");
    expect(sent()[0]!.submissionId).toBe(SUB); expect(new Set(sent().map((x) => x.submissionId)).size).toBe(4);
    expect(route).toHaveBeenCalledTimes(1); expect(db.calls[1]!.queries[0]!.text).toContain("app.link_ride_group(");
  });
  it("renvoyer le formulaire redonne les mêmes identifiants", async () => {
    db.replies.push([[{ client_id: "c1" }]], [[]], [[{ client_id: "c1" }]], [[]]);
    await createSeries(D, base); const once = sent().map((x) => x.submissionId); create.mockClear(); await createSeries(D, base);
    expect(sent().map((x) => x.submissionId)).toEqual(once);
  });
  it("aller-retour : autant de véhicules au retour, adresses inversées", async () => {
    db.replies.push([[{ client_id: "c1" }]], [[]]);
    await expect(createSeries(D, { ...base, returnAt: "2027-03-24T18:00", returnNotes: "Vol AF 7732" })).resolves.toMatchObject({ legs: 2, vehicles: 4 });
    expect(sent()).toHaveLength(8); expect(new Set(sent().map((x) => x.submissionId)).size).toBe(8);
    expect(sent()[4]).toMatchObject({ pickup: base.dropoff, pickupAt: "2027-03-24T18:00", passengers: 8, notes: "Groupe de 30 personnes, véhicule 1 sur 4. Vol AF 7732" }); expect(route).toHaveBeenCalledTimes(2);
  });
  it.each([[{ group: { people: 30, luggage: 0, vehicles: 2 } }, "group.vehicles"], [{ group: null }, "group.people"], [{ group: { people: "30", luggage: 0, vehicles: 4 } }, "group.people"], [{ repeatWeeks: 2 }, "repeatWeeks"], [{ returnAt: "2027-03-21T08:00" }, "returnAt"], [{ notes: "x".repeat(460) }, "notes"]])("%j : rien n'est créé", async (change, field) => {
    await expect(createSeries(D, { ...base, ...change })).rejects.toMatchObject({ field }); expect(create).not.toHaveBeenCalled();
  });
});

describe("fiche", () => {
  const row = (o: object) => ({ id: "x", is_return: false, position: 1, vehicles: 3, people: 21, pickup_at: "2027-03-22T07:00:00Z", status: "confirmed", passengers: 7, total_cents: "6000", taker: null, offered: false, ...o });
  it("propose les autres places encore libres, à plus d'une heure du départ", async () => {
    db.replies.push([[row({ id: "a" }), row({ id: "b", position: 2 }), row({ id: "c", position: 3, taker: "Fictif", status: "accepted" }), row({ id: "ra", is_return: true }), row({ id: "rb", is_return: true, position: 2, offered: true }), row({ id: "rc", is_return: true, position: 3 })]]);
    const rides = await getMyGroup(D, "a"); expect(rides[0]!.totalCents).toBe(6000);
    expect(shareable(rides, "a", Date.parse("2027-03-20T07:00:00Z")).map((r) => r.id)).toEqual(["b", "rc"]);
    expect(shareable(rides, "a", Date.parse("2027-03-22T06:30:00Z"))).toEqual([]);
  });
  it("une panne ne bloque pas la fiche", async () => { db.replies.push(new Error("relation inconnue")); await expect(getMyGroup(D, "a")).resolves.toEqual([]); });
});
