import { DEPARTMENTS, REGIONS, cityBySlug } from "@relais/shared";
import { describe, expect, it } from "vitest";
import { CITY_PROFILES } from "./city-profiles";
import { CITY_TRAVEL_ADVICE, DEPARTMENT_TRAVEL_ADVICE, REGION_TRAVEL_ADVICE, localDescription } from "./local-editorial";

describe("contenu éditorial des destinations", () => {
  it("couvre exactement les 96 départements, 13 régions et toutes les villes éditorialisées", () => {
    expect(Object.keys(DEPARTMENT_TRAVEL_ADVICE).sort()).toEqual(DEPARTMENTS.map((d) => d.code).sort());
    expect(Object.keys(REGION_TRAVEL_ADVICE).sort()).toEqual(REGIONS.map((r) => r.slug).sort());
    expect(Object.keys(CITY_TRAVEL_ADVICE).sort()).toEqual(Object.keys(CITY_PROFILES).sort());
    expect(Object.keys(CITY_TRAVEL_ADVICE).length).toBe(116);
  });
  it("conseils substantiels distincts, sans prix ni promesse de disponibilité", () => {
    const texts = [...Object.values(DEPARTMENT_TRAVEL_ADVICE).map((a) => a.text), ...Object.values(REGION_TRAVEL_ADVICE).map((a) => a.text), ...Object.values(CITY_TRAVEL_ADVICE)];
    expect(new Set(texts).size).toBe(texts.length);
    for (const t of texts) {
      expect(t.length, t).toBeGreaterThan(85);
      expect(t).not.toMatch(/€|\bgaranti|toujours disponible|24\s?h\/24|n°\s?1/iu);
    }
    const headings = [...Object.values(DEPARTMENT_TRAVEL_ADVICE).map((a) => a.title), ...Object.values(REGION_TRAVEL_ADVICE).map((a) => a.title)];
    expect(new Set(headings).size).toBe(headings.length);
  });
  it("descriptions uniques, bornées et sans disponibilité fictive", () => {
    const descriptions = [
      ...DEPARTMENTS.map((d) => localDescription(d.name, `${DEPARTMENT_TRAVEL_ADVICE[d.code]!.title}. ${DEPARTMENT_TRAVEL_ADVICE[d.code]!.text}`, false)),
      ...REGIONS.map((r) => localDescription(r.name, `${REGION_TRAVEL_ADVICE[r.slug]!.title}. ${REGION_TRAVEL_ADVICE[r.slug]!.text}`, false)),
      ...Object.entries(CITY_TRAVEL_ADVICE).map(([slug, advice]) => localDescription(cityBySlug(slug)!.name, advice, false)),
    ];
    expect(new Set(descriptions).size).toBe(descriptions.length);
    for (const d of descriptions) { expect(d.length, d).toBeGreaterThanOrEqual(70); expect(d.length, d).toBeLessThanOrEqual(158); }
    expect(localDescription("Nantes", "Gare Nord ou Sud.", false)).toContain("VTC non réservable");
    expect(localDescription("Nantes", "Gare Nord ou Sud.", true)).toContain("Prix avant demande");
    expect(localDescription("Nantes", "Gare Nord ou Sud.", false)).toContain("Gare Nord ou Sud");
  });
});