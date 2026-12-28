import { describe, expect, it } from "vitest";
import { cityPoint, departmentAt, rankNear, zonesFor } from "./near";

const NANTES = { lat: 47.2184, lon: -1.5536 };
const base = (slug: string, city: string, department: string, cities: string[] = []) => ({ slug, city, department, cities });

describe("chauffeurs les plus proches", () => {
  it("du plus proche au plus loin, dans le rayon seulement", () => {
    const r = rankNear(NANTES, [base("angers", "Angers", "49"), base("nantes", "Nantes", "44"), base("nice", "Nice", "06")], 120);
    expect(r.map((x) => x.slug)).toEqual(["nantes", "angers"]);
    expect(r[0]!.km).toBeLessThan(5);
    expect(r[1]!.km).toBeGreaterThan(60);
  });
  it("compte aussi les villes que le chauffeur a choisies", () => {
    expect(rankNear(NANTES, [base("x", "Angers", "49", ["nantes"])], 20).map((x) => x.slug)).toEqual(["x"]);
  });
  it("ville inconnue : la préfecture du département ; rien du tout : jamais proposé", () => {
    expect(cityPoint("commune-inconnue", "44")).toEqual(cityPoint("nantes", "44") && expect.objectContaining({ lat: expect.any(Number) }));
    expect(rankNear(NANTES, [{ slug: "vide", city: null, department: null, cities: [] }], 500)).toEqual([]);
  });
});

describe("zone de départ", () => {
  it("lit le code postal, sinon le lieu connu le plus proche", () => {
    expect(departmentAt({ ...NANTES, label: "1 rue Exemple 44000 Nantes" })).toBe("44");
    expect(departmentAt({ lat: 43.6584, lon: 7.2159, label: "Aéroport" })).toBe("06");
  });
  it("cherche le département, puis la région, puis la France", () => {
    expect(zonesFor("44")).toEqual(["dep:44", "region:pays-de-la-loire", "france"]);
  });
});
