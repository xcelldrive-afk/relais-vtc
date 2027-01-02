import { departmentByCode, DEPARTMENTS, regionOfDepartment } from "@relais/shared";
import { describe, expect, it } from "vitest";
import { DEPARTMENT_CONTENT } from "./department-content";
import { DEPARTMENT_DATA, EVENT_DEPARTMENT } from "./department-data";
import { airportsNear, departmentAnswers, eventsIn, nearDepartments, ofPlace, prefectureOf, siteAccess, stationsOf } from "./department-view";
import { EVENTS, searchItems } from "./region-content";

const today = "2026-12-28", d = (code: string) => departmentByCode(code)!;
describe("pages des départements", () => {
  it("chaque département a son contour, son repère, ses lieux et des voisins", () => {
    for (const x of DEPARTMENTS) {
      const c = DEPARTMENT_CONTENT[x.code]!, v = DEPARTMENT_DATA[x.code]!;
      expect(c.tip.length, x.name).toBeGreaterThan(90);
      expect(c.sites.length, x.name).toBeGreaterThanOrEqual(3);
      expect(v.d.startsWith("M"), x.name).toBe(true);
      expect(v.towns.length, x.name).toBeGreaterThan(0);
      expect(nearDepartments(x.code).length, x.name).toBeGreaterThan(0);
      expect(v.stations.length > 0 || x.code === "07", x.name).toBe(true);
    }
  });
  it("aucune page ne répète une autre : repères et réponses propres à chacune", () => {
    expect(new Set(DEPARTMENTS.map((x) => DEPARTMENT_CONTENT[x.code]!.tip)).size).toBe(96);
    expect(new Set(DEPARTMENTS.map((x) => departmentAnswers(x, 0, today)[0]!.answer)).size).toBe(96);
  });
  it("les voisins le sont dans les deux sens", () => {
    for (const x of DEPARTMENTS) for (const n of DEPARTMENT_DATA[x.code]!.near) expect(DEPARTMENT_DATA[n]!.near, `${x.code} ${n}`).toContain(x.code);
  });
  it("aéroports : ceux du département d'abord dans le compte, distances croissantes", () => {
    expect(airportsNear("32")[0]!.slug).toBe("aeroport-toulouse-blagnac");
    expect(airportsNear("2A").filter((h) => h.inside).length).toBe(2);
    for (const x of DEPARTMENTS) { const km = airportsNear(x.code).map((h) => h.km); expect(km.length).toBeGreaterThanOrEqual(3); expect([...km].sort((a, b) => a - b)).toEqual(km); }
  });
  it("chaque événement est rangé dans un département de sa région", () => {
    for (const x of EVENTS) expect(regionOfDepartment(EVENT_DEPARTMENT[x.name])?.slug, x.name).toBe(x.region);
    expect(eventsIn("44", today).map((x) => x.name)).toContain("Hellfest");
  });
  it("sans chauffeur, la réponse le dit ; avec, elle les compte", () => {
    const text = (n: number) => departmentAnswers(d("33"), n, today).map((f) => f.answer).join(" ");
    expect(text(0)).toContain("Pas encore");
    expect(text(0)).not.toMatch(/réservables? aujourd'hui\. Vous/);
    expect(text(2)).toContain("2 chauffeurs y sont réservables");
  });
  it("articles français, gare reconnue par le formulaire, recherche par ville", () => {
    expect([ofPlace("Le Mans"), ofPlace("Auch"), ofPlace("Nantes"), ofPlace("Évreux")]).toEqual(["du Mans", "d'Auch", "de Nantes", "d'Évreux"]);
    expect(prefectureOf(d("13"))).toBe("Marseille");
    expect(stationsOf("44")[0]!.hub?.slug).toBe("gare-de-nantes");
    expect(searchItems().filter((i) => i.key.split(" ").includes("auch")).map((i) => i.href)).toContain("/chauffeurs/departement/gers");
  });
  it("la gare la plus proche peut être dans le département voisin, et une gare trop loin n'est pas citée", () => {
    const puy = siteAccess("85").find((s) => s.city === "Les Epesses")!;
    expect(puy.station).toEqual({ name: "Cholet", km: 20 });
    expect(siteAccess("2A").find((s) => s.city === "Bonifacio")!.station).toBeNull();
    // Jamais une gare de l'autre côté de l'eau ou d'un massif.
    expect(siteAccess("29").find((s) => s.city === "Plogoff")!.station!.name).toBe("Quimper");
    expect(siteAccess("85").find((s) => s.city === "Beauvoir-sur-Mer")!.station!.name).toBe("Challans");
    for (const x of DEPARTMENTS) expect(siteAccess(x.code).length, x.name).toBe(DEPARTMENT_CONTENT[x.code]!.sites.length);
  });
});
