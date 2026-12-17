import { beforeEach, describe, expect, it, vi } from "vitest";

const owner = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner }));
const { cityLabel, citySlug, getCity, getDirectory, groupByCity } = await import("./directory");

beforeEach(() => owner.mockReset());

describe("citySlug et cityLabel", () => {
  it.each([
    ["Nantes", "nantes"],
    [" NANTES ", "nantes"],
    ["Saint-Herblain", "saint-herblain"],
    ["saint herblain", "saint-herblain"],
    ["Rezé", "reze"],
    ["L'Île-d'Yeu", "l-ile-d-yeu"],
    ["", ""],
  ])("%j → %j", (v, e) => {
    expect(citySlug(v)).toBe(e);
  });

  it("nom affiché : une écriture avec minuscules, sinon majuscules adoucies", () => {
    expect(cityLabel(["NANTES", "Nantes"])).toBe("Nantes");
    expect(cityLabel(["SAINT-HERBLAIN"])).toBe("Saint-Herblain");
    expect(cityLabel(["LA BAULE-ESCOUBLAC"])).toBe("La Baule-Escoublac");
  });
});

const row = (over: Record<string, unknown>) => ({
  slug: "xcell-cars", company_name: "XCELL CARS", city: "NANTES", vehicle_label: "Peugeot 508", vehicle_category: "berline", seats: 4,
  minimum_cents: 3500, since: "2026-12-01T10:00:00Z", ...over,
});

describe("getDirectory et groupByCity", () => {
  it("lit l'annuaire public et regroupe par ville (casse et accents confondus)", async () => {
    owner.mockResolvedValueOnce([row({}), row({ slug: "wmn-vtc", company_name: "WMN VTC", city: "Nantes", vehicle_label: null, minimum_cents: 5000 }), row({ slug: "r", city: "Rezé" })]);
    const entries = await getDirectory();
    expect(owner.mock.calls[0]![0].join("")).toContain("app.public_directory()");
    expect(entries[0]).toMatchObject({ slug: "xcell-cars", company: "XCELL CARS", vehicle: "Peugeot 508", minimumCents: 3500, photoKey: null });
    const cities = groupByCity(entries);
    expect(cities.map((c) => [c.slug, c.name, c.drivers.length])).toEqual([["nantes", "Nantes", 2], ["reze", "Rezé", 1]]);
  });

  it("getCity : ville connue → chauffeurs ; inconnue ou mal formée → null", async () => {
    owner.mockResolvedValue([row({})]);
    await expect(getCity("nantes")).resolves.toMatchObject({ name: "Nantes", drivers: [{ slug: "xcell-cars" }] });
    await expect(getCity("paris")).resolves.toBeNull();
    owner.mockClear();
    await expect(getCity("../x")).resolves.toBeNull();
    expect(owner).not.toHaveBeenCalled();
  });
});
