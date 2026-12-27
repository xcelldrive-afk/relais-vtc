import { describe, expect, it } from "vitest";
import { CITIES, cityBySlug, departmentByCode, DEPARTMENTS, departmentBySlug, placeSlug } from "./territories";
import { TRANSPORT_HUBS } from "./hubs";

describe("départements et villes", () => {
  it("96 départements métropolitains, codes, liens et villes uniques", () => {
    expect(DEPARTMENTS).toHaveLength(96);
    for (const list of [DEPARTMENTS.map((d) => d.code), DEPARTMENTS.map((d) => d.slug), CITIES.map((c) => c.slug)]) expect(new Set(list).size).toBe(list.length);
    expect(new Set(CITIES.map((c) => c.department)).size).toBe(96);
  });
  it("s'écrit correctement en français", () => {
    expect(["44", "69", "33", "13", "75", "02", "2A"].map((c) => departmentByCode(c)!.inName)).toEqual(["en Loire-Atlantique", "dans le Rhône", "en Gironde", "dans les Bouches-du-Rhône", "à Paris", "dans l'Aisne", "en Corse-du-Sud"]);
  });
  it("liens stables", () => {
    expect(departmentBySlug("cote-d-or")?.code).toBe("21");
    expect(cityBySlug("les-sables-d-olonne")).toMatchObject({ name: "Les Sables-d'Olonne", department: "85" });
    expect(placeSlug("  Rezé ")).toBe("reze");
    expect(departmentByCode("20") ?? departmentByCode(null)).toBeNull();
  });
  it("chaque ville avec gare ou aéroport est connue", () => {
    for (const h of TRANSPORT_HUBS) expect(cityBySlug(h.citySlug)?.name).toBe(h.cityName);
  });
});
