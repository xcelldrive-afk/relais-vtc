import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { getTerritories, readTerritories, saveTerritories } = await import("./territories");
const D = "11111111-1111-4111-8111-111111111111";
beforeEach(() => db.reset());

describe("villes dans l'annuaire", () => {
  it("liste fermée, doublons retirés, six villes au plus", () => {
    expect(readTerritories("44", ["nantes", "nantes", "pornic"])).toEqual({ department: "44", cities: ["nantes", "pornic"] });
    expect(readTerritories("", [])).toHaveProperty("error");
    expect(readTerritories("44", ["atlantide"])).toHaveProperty("error");
    expect(readTerritories("44", ["nantes", "pornic", "reze", "saint-nazaire", "angers", "cholet", "saumur"])).toHaveProperty("error");
  });
  it("chaque chauffeur n'écrit que sa fiche", async () => {
    await saveTerritories(D, { department: "44", cities: ["nantes"] });
    expect(db.calls[0]).toMatchObject({ userId: D });
    expect(db.calls[0]!.queries[0]!.values).toEqual([D, "44", ["nantes"]]);
  });
  it("sans la migration 0091 : réglage fermé ; une panne n'est pas masquée", async () => {
    db.replies.push(Object.assign(new Error("base"), { code: "42P01" }), Object.assign(new Error("base"), { code: "08006" }));
    expect(await getTerritories(D)).toBeNull();
    await expect(getTerritories(D)).rejects.toThrow("base");
  });
});
