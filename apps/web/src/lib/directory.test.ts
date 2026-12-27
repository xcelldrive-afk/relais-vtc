import { beforeEach, describe, expect, it, vi } from "vitest";

const owner = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner }));
const { cityLabel, citySlug, getCity, getDepartment, getDirectory, groupByCity, groupByDepartment, searchDirectory } = await import("./directory");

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

describe("départements et villes choisies", () => {
  const rows = [
    row({ slug: "reze", company_name: "Rezé VTC", city: "Rezé", department: "44", cities: ["nantes", "ville-inconnue"], seats: 7, vehicle_category: "van" }),
    row({ slug: "nantais", company_name: "Le Nantais", city: "Nantes", department: null, cities: [] }),
    row({ slug: "village", company_name: "Village VTC", city: "Le Pellerin", department: "44", cities: ["la-roche-sur-yon"], seats: null }),
  ];
  it("un chauffeur apparaît dans les villes qu'il a choisies, après ceux de la ville", async () => {
    owner.mockResolvedValueOnce(rows);
    expect((await getCity("nantes"))?.drivers.map((d) => d.slug)).toEqual(["nantais", "reze"]);
  });
  it("département déduit de la ville ou choisi ; une ville choisie ailleurs ouvre aussi son département", async () => {
    owner.mockResolvedValue(rows);
    const all = groupByDepartment(await getDirectory());
    expect(all.map((d) => [d.department.code, d.drivers.length, d.cities.map((c) => c.name)])).toEqual([["44", 3, ["Le Pellerin", "Nantes", "Rezé"]], ["85", 1, ["La Roche-sur-Yon"]]]);
    expect((await getDepartment("vendee"))?.drivers.map((d) => d.slug)).toEqual(["village"]);
    expect(await getDepartment("rhone")).toBeNull();
    expect(await getDepartment("../x")).toBeNull();
  });
  it("base sans la migration 0091 : l'annuaire par ville continue de marcher", async () => {
    owner.mockResolvedValueOnce([row({ department: undefined, cities: undefined })]);
    const [e] = await getDirectory();
    expect(e).toMatchObject({ department: null, cities: [] });
    expect(groupByDepartment([e!]).map((d) => d.department.code)).toEqual(["44"]);
  });
  it("recherche : ville, département, numéro, nom, places et véhicule", async () => {
    owner.mockResolvedValue(rows);
    const list = await getDirectory(), find = (q: string, passengers = 1, category = "") => searchDirectory(list, { q, passengers, category }).map((d) => d.slug);
    expect(find("REZÉ")).toEqual(["reze"]);
    expect(find("nant")).toEqual(["nantais", "reze"]);
    expect(find("44")).toEqual(["nantais", "reze", "village"]);
    expect(find("vendée")).toEqual(["village"]);
    expect(find("roche sur yon")).toEqual(["village"]);
    expect(find("", 6)).toEqual(["reze", "village"]);
    expect(find("nantes", 1, "van")).toEqual(["reze"]);
    expect(find("lyon")).toEqual([]);
  });
});
