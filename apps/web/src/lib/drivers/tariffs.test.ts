import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { getDriverPricing, saveDriverPricing, TariffsInputError } = await import("./tariffs");

const ID = "11111111-1111-1111-1111-111111111111";
const noOptions = { baby_seat: { offered: false, price: "" }, child_seat: { offered: false, price: "" }, booster: { offered: false, price: "" }, welcome_sign: { offered: false, price: "" }, luggage: { offered: false, price: "" }, pet: { offered: false, price: "" } };

beforeEach(() => db.reset());

describe("getDriverPricing", () => {
  it("sans grille : tariff null, aucune option", async () => {
    db.replies.push([[], []]);
    await expect(getDriverPricing(ID)).resolves.toEqual({ tariff: null, options: {} });
  });

  it("avec grille et options proposées", async () => {
    db.replies.push([
      [{ base_cents: 800, per_km_cents: 200, per_min_cents: 0, minimum_cents: 2500 }],
      [{ kind: "child_seat", price_cents: 0 }, { kind: "welcome_sign", price_cents: 1000 }],
    ]);
    await expect(getDriverPricing(ID)).resolves.toEqual({
      tariff: { baseCents: 800, perKmCents: 200, perMinCents: 0, minimumCents: 2500, surcharge: { nightPct: 0, nightFrom: 20, nightTo: 7, sundayPct: 0 } },
      options: { child_seat: 0, welcome_sign: 1000 },
    });
    expect(db.calls[0]!.queries[1]!.text).toContain("available");
  });
});

describe("saveDriverPricing", () => {
  it("convertit « 8,50 » en centimes et écrit les 7 options", async () => {
    await saveDriverPricing(ID, { base: "8,50", perKm: "2", perMin: "0", minimum: "25", options: { ...noOptions, child_seat: { offered: true, price: "0" } } });
    const qs = db.calls[0]!.queries;
    expect(qs[0]!.text).toContain("INSERT INTO app.driver_tariffs");
    expect(qs[0]!.values).toEqual(expect.arrayContaining([850, 200, 0, 2500]));
    const optionQueries = qs.slice(1);
    expect(optionQueries).toHaveLength(7);
    const child = optionQueries.find((q) => q.values.includes("child_seat"))!;
    expect(child.values).toEqual(expect.arrayContaining([0, true]));
    const waiting = optionQueries.find((q) => q.values.includes("waiting"))!;
    expect(waiting.values).toContain(false);
  });

  it("majorations : « 20 % » accepté, vide = aucune, absentes du formulaire = inchangées", async () => {
    const grid = { base: "8", perKm: "2", perMin: "", minimum: "", options: noOptions };
    await saveDriverPricing(ID, { ...grid, surcharge: { nightPct: "20 %", nightFrom: "21", nightTo: "6", sundayPct: "" } });
    expect(db.calls[0]!.queries.find((q) => q.text.includes("night_pct"))!.values).toEqual([20, 21, 6, 0, ID]);
    await saveDriverPricing(ID, grid);
    expect(db.calls[1]!.queries.some((q) => q.text.includes("night_pct"))).toBe(false);
  });

  it.each([[{ nightPct: "101" }, "nightPct"], [{ nightPct: "-5" }, "nightPct"], [{ sundayPct: "12,5" }, "sundayPct"], [{ nightTo: "20" }, "nightHours"], [{ nightFrom: "24" }, "nightHours"]])("majoration refusée : %o", async (bad, champ) => {
    await expect(saveDriverPricing(ID, { base: "8", perKm: "2", perMin: "", minimum: "", options: noOptions, surcharge: { nightPct: "20", nightFrom: "20", nightTo: "7", sundayPct: "10", ...bad } })).rejects.toMatchObject({ field: champ });
    expect(db.calls).toHaveLength(0);
  });

  it("option non cochée : enregistrée non proposée", async () => {
    await saveDriverPricing(ID, { base: "8", perKm: "2", perMin: "", minimum: "", options: noOptions });
    const booster = db.calls[0]!.queries.find((q) => q.values.includes("booster"))!;
    expect(booster.values).toContain(false);
  });

  it("prix au km de 25 € : refusé, sans requête", async () => {
    const err = await saveDriverPricing(ID, { base: "8", perKm: "25", perMin: "0", minimum: "0", options: noOptions }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(TariffsInputError);
    expect((err as InstanceType<typeof TariffsInputError>).field).toBe("perKm");
    expect(db.calls).toHaveLength(0);
  });

  it("prise en charge vide : refusée", async () => {
    const err = await saveDriverPricing(ID, { base: "", perKm: "2", perMin: "0", minimum: "0", options: noOptions }).catch((e: unknown) => e);
    expect((err as InstanceType<typeof TariffsInputError>).field).toBe("base");
  });

  it("option proposée sans prix valide : refusée", async () => {
    const err = await saveDriverPricing(ID, { base: "8", perKm: "2", perMin: "0", minimum: "0", options: { ...noOptions, pet: { offered: true, price: "abc" } } }).catch((e: unknown) => e);
    expect((err as InstanceType<typeof TariffsInputError>).field).toBe("pet");
  });
});
