import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const create = vi.fn();
vi.mock("@/lib/bookings/create-booking", async (orig) => ({
  ...(await orig<typeof import("@/lib/bookings/create-booking")>()),
  createBooking: (...a: unknown[]) => create(...a),
}));
const priceRide = vi.fn();
vi.mock("@/lib/bookings/price", async (orig) => ({ ...(await orig<typeof import("@/lib/bookings/price")>()), priceRide: (...a: unknown[]) => priceRide(...a) }));
const { createSeries, seriesId, MAX_REPEAT } = await import("./series");

const D = "11111111-1111-1111-1111-111111111111";
const SUB = "5b1d7c1e-3f0a-4c1e-9d6a-2b3c4d5e6f70";
const base = {
  submissionId: SUB, pickup: { label: "Gare", lon: -1.5, lat: 47.2 }, dropoff: { label: "Clinique", lon: -1.55, lat: 47.21 },
  pickupAt: "2027-03-22T08:00", passengers: 1, luggage: 0, vehicleCategory: "berline", options: {}, client: { fullName: "Mme Fictive" }, mode: "confirm",
};

beforeEach(() => { create.mockReset(); db.reset(); priceRide.mockReset().mockResolvedValue({ route: { durationS: 1800 } }); });

describe("seriesId", () => {
  it("identifiant stable par semaine (renvoyer le formulaire ne crée pas de doublon)", () => {
    expect(seriesId(SUB, 1)).toBe(seriesId(SUB, 1));
    expect(seriesId(SUB, 1)).not.toBe(seriesId(SUB, 2));
    expect(seriesId(SUB, 1)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("createSeries", () => {
  it("sans répétition : une seule course", async () => {
    create.mockResolvedValue({ bookingId: "b0", reference: "RV-1", totalCents: 4000 });
    await expect(createSeries(D, { ...base, repeatWeeks: 0 })).resolves.toEqual({ first: "b0", count: 1, legs: 1 });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("3 semaines de plus : mêmes infos, client de la première course, heure de Paris semaine après semaine", async () => {
    create.mockResolvedValueOnce({ bookingId: "b0", reference: "RV-1", totalCents: 4000 }).mockResolvedValue({ bookingId: "bx", reference: "RV-x", totalCents: 4000 });
    db.replies.push([[{ client_id: "c1" }]]);
    await expect(createSeries(D, { ...base, repeatWeeks: 3 })).resolves.toEqual({ first: "b0", count: 4, legs: 1 });
    expect(create.mock.calls[0]![1]).toMatchObject({ submissionId: SUB, pickupAt: "2027-03-22T08:00", client: { fullName: "Mme Fictive" } });
    // passage à l'heure d'été le 28 mars : 08:00 reste 08:00 à Paris
    expect(create.mock.calls.slice(1).map((c) => (c[1] as { pickupAt: string }).pickupAt)).toEqual(["2027-03-29T08:00", "2027-04-05T08:00", "2027-04-12T08:00"]);
    expect(create.mock.calls[1]![1]).toMatchObject({ submissionId: seriesId(SUB, 1), client: { id: "c1" } });
    expect(create.mock.calls[1]![1]).not.toHaveProperty("repeatWeeks");
  });

  it.each([-1, 12, 1.5, "3"])("répétition invalide %j : rien n'est créé", async (n) => {
    await expect(createSeries(D, { ...base, repeatWeeks: n })).rejects.toMatchObject({ field: "repeatWeeks" });
    expect(create).not.toHaveBeenCalled();
  });

  it("plafond : 11 semaines de plus (12 courses)", () => expect(MAX_REPEAT).toBe(11));
});

describe("aller-retour", () => {
  const trip = { ...base, notes: "Vol AF 7731", returnAt: "2027-03-24T18:00" };
  it("deux courses : adresses inversées, même client, notes de chaque trajet, puis reliées", async () => {
    create.mockResolvedValueOnce({ bookingId: "aller" }).mockResolvedValueOnce({ bookingId: "retour" });
    db.replies.push([[{ client_id: "c1" }]], [[]]);
    await expect(createSeries(D, { ...trip, returnNotes: "Vol AF 7732" })).resolves.toEqual({ first: "aller", count: 1, legs: 2 });
    const [out, back] = create.mock.calls.map((c) => c[1] as Record<string, unknown>);
    expect(out).toMatchObject({ submissionId: SUB, pickup: base.pickup, notes: "Vol AF 7731" }); expect(out).not.toHaveProperty("returnAt");
    expect(back).toMatchObject({ pickup: base.dropoff, dropoff: base.pickup, pickupAt: "2027-03-24T18:00", notes: "Vol AF 7732", client: { id: "c1" }, mode: "confirm" });
    expect(back!.submissionId).not.toBe(SUB); expect(db.calls[1]!.queries[0]!.text).toContain("app.link_round_trip(");
  });
  it("répété : aller et retour chaque semaine, identifiants tous différents", async () => {
    create.mockResolvedValue({ bookingId: "b" }); db.replies.push([[{ client_id: "c1" }]], [[]], [[]], [[]]);
    await expect(createSeries(D, { ...trip, repeatWeeks: 2 })).resolves.toEqual({ first: "b", count: 3, legs: 2 });
    const sent = create.mock.calls.map((c) => c[1] as { submissionId: string; pickupAt: string });
    expect(new Set(sent.map((x) => x.submissionId)).size).toBe(6);
    expect(sent.map((x) => x.pickupAt)).toEqual(["2027-03-22T08:00", "2027-03-24T18:00", "2027-03-29T08:00", "2027-03-31T18:00", "2027-04-05T08:00", "2027-04-07T18:00"]);
  });
  it.each(["", "2027-03-22T08:10", "2027-03-21T08:00", 5])("retour impossible %j : l'aller n'est pas créé non plus", async (returnAt) => {
    await expect(createSeries(D, { ...trip, returnAt })).rejects.toMatchObject({ field: "returnAt" });
    expect(create).not.toHaveBeenCalled();
  });
});
