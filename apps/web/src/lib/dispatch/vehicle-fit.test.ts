import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...args: Parameters<typeof db.withUser>) => db.withUser(...args) }));
const { listActiveVehicles, vehicleWarning } = await import("./vehicle-fit");
const driver = "11111111-1111-4111-8111-111111111111";
const need = { vehicleCategory: "berline", passengers: 2, luggage: 2 };
const tesla = { category: "electrique", seats: 4, luggage: 2 };

beforeEach(() => db.reset());

describe("véhicule du chauffeur face à une course proposée", () => {
  it("ne lit que les véhicules actifs du chauffeur connecté", async () => {
    db.replies.push([[{ category: "van", seats: "8", luggage_capacity: null }]]);
    expect(await listActiveVehicles(driver)).toEqual([{ category: "van", seats: 8, luggage: null }]);
    expect(db.calls).toHaveLength(1);
  });
  it("ne dit rien quand un véhicule convient, ou quand la capacité bagages n'est pas renseignée", () => {
    expect(vehicleWarning(need, [tesla])).toBeNull();
    expect(vehicleWarning({ ...need, luggage: 6 }, [{ ...tesla, luggage: null }])).toBeNull();
  });
  it("signale les places, la catégorie, les bagages et l'absence de véhicule", () => {
    expect(vehicleWarning({ ...need, passengers: 6 }, [tesla])).toContain("Il faut 6 places");
    expect(vehicleWarning({ ...need, vehicleCategory: "van" }, [tesla])).toContain("demande un van");
    expect(vehicleWarning({ ...need, luggage: 5 }, [tesla])).toContain("5 bagages");
    expect(vehicleWarning(need, [])).toContain("Aucun véhicule actif");
  });
  it("exige que le même véhicule réunisse les places et la catégorie", () => {
    expect(vehicleWarning({ vehicleCategory: "van", passengers: 6, luggage: 0 }, [{ category: "van", seats: 5, luggage: 5 }, { category: "berline", seats: 7, luggage: 5 }])).toContain("demande un van");
  });
});
