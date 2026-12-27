import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ calls: [] as { text: string; values: unknown[] }[], fail: null as null | { code: string; detail?: string } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  withUser: async (_id: string, build: (sql: (s: TemplateStringsArray, ...v: unknown[]) => unknown) => unknown[]) => {
    build((s, ...values) => db.calls.push({ text: s.join("?"), values }));
    if (db.fail) throw Object.assign(new Error("base"), db.fail);
    return [[{ booking_id: "course-1" }]];
  },
}));
vi.mock("@/lib/route", () => ({ inFrance: (p: { lat: number }) => p.lat > 41, computeRoute: async () => ({ distanceM: 12000.4, durationS: 1500.2, source: "ign" }) }));
import { bookBusinessRide, setTraveller } from "./business-booking";

const ride = { pickup: { label: "Gare de Nantes", lon: -1.54, lat: 47.21 }, dropoff: { label: "Aéroport", lon: -1.61, lat: 47.15 }, luggage: 1, vehicleCategory: "berline" };
beforeEach(() => { db.calls.length = 0; db.fail = null; });

describe("course entreprise", () => {
  it("n'envoie jamais de prix : la base reprend celui du devis", async () => {
    await expect(bookBusinessRide("a", "o", "r", { ...ride, amountCents: 1, totalCents: 1 })).resolves.toBe("course-1");
    const sent = JSON.parse(String(db.calls[0]!.values[2]));
    expect(sent).toMatchObject({ pickupLabel: "Gare de Nantes", distanceM: 12000, durationS: 1500, luggage: 1 });
    expect(JSON.stringify(sent)).not.toMatch(/cents/i);
  });
  it("refuse une adresse absente ou hors de France avant d'appeler la base", async () => {
    await expect(bookBusinessRide("a", "o", "r", { ...ride, dropoff: null })).rejects.toMatchObject({ reason: "address" });
    await expect(bookBusinessRide("a", "o", "r", { ...ride, dropoff: { label: "Alger", lon: 3, lat: 36 } })).rejects.toMatchObject({ reason: "address" });
    expect(db.calls).toHaveLength(0);
  });
  it("traduit les refus de la base", async () => {
    for (const [fail, reason] of [[{ code: "55000" }, "not_accepted"], [{ code: "22023", detail: "traveller" }, "traveller"], [{ code: "22023" }, "past"], [{ code: "42501" }, "not_driver"]] as const) {
      db.fail = fail;
      await expect(bookBusinessRide("a", "o", "r", ride)).rejects.toMatchObject({ reason });
    }
  });
  it("met le téléphone du voyageur au format international, et refuse un numéro illisible", async () => {
    await setTraveller("u", "o", "r", " Voyageur Fictif ", "06 00 00 00 96");
    expect(db.calls[0]!.values.slice(2)).toEqual(["Voyageur Fictif", "+33600000096"]);
    await expect(setTraveller("u", "o", "r", "Voyageur", "12")).rejects.toMatchObject({ reason: "phone" });
    db.fail = { code: "55000" };
    await expect(setTraveller("u", "o", "r", "Voyageur", "")).rejects.toMatchObject({ reason: "started" });
  });
});
