import { CITIES, cityBySlug, DEPARTMENTS, REGIONS } from "@relais/shared";
import { describe, expect, it } from "vitest";
import { CITY_DATA } from "./city-data";
import { CITY_PROFILES } from "./city-profiles";
import { cityAirports, cityQuestions, cityStations, hasCityPage, nearCities } from "./city-view";
import { atPlace } from "./seo-paths";
import { DEPARTMENT_LIFE, REGION_LIFE } from "./territory-life";

const today = "2026-12-28";
const texts = [...Object.values(CITY_PROFILES).flatMap((p) => [p.arrive, p.visit, p.season, p.work]), ...Object.values(DEPARTMENT_LIFE).flatMap((l) => [l.season, l.work]), ...Object.values(REGION_LIFE).flatMap((l) => [l.visit, l.season, l.work])];
describe("région, département, ville", () => {
  it("chaque niveau est complet : 13 régions, 96 départements, une position pour chaque ville", () => {
    for (const r of REGIONS) expect(REGION_LIFE[r.slug], r.slug).toBeTruthy();
    for (const d of DEPARTMENTS) expect(DEPARTMENT_LIFE[d.code], d.code).toBeTruthy();
    for (const c of CITIES) expect(CITY_DATA[c.slug], c.slug).toHaveLength(3);
    for (const slug of Object.keys(CITY_PROFILES)) expect(cityBySlug(slug), slug).toBeTruthy();
  });
  it("aucune phrase reprise d'une page à l'autre, même en partie", () => {
    const sentences = texts.flatMap((t) => t.split(/(?<=[.;]) /)).filter((x) => x.length > 45);
    expect(sentences.filter((x, i) => sentences.indexOf(x) !== i)).toEqual([]);
  });
  it("ni prix, ni promesse, ni superlatif, ni tiret long", () => {
    for (const t of texts) { expect(t).not.toMatch(/€|euros\b|meilleur|n°\s?1|garanti|toujours disponible|24\s?h\/24|leader|pas cher|incontournable le|—|\d\s?(min|heures?) de/i); expect(t.endsWith("."), t).toBe(true); expect(t.length, t).toBeLessThanOrEqual(230); }
  });
  it("réponses calculées : aéroport le plus proche, gare absente dite, chauffeur absent dit", () => {
    expect(cityAirports("annecy")[0]!.slug).toBe("aeroport-de-chambery");
    expect(cityStations("saint-tropez")[0]?.name ?? "aucune").not.toContain("Nice");
    expect(cityStations("porto-vecchio")).toEqual([]);
    // Une petite gare reste une gare.
    for (const slug of ["pornic", "chateaubriant", "reze", "tourcoing"]) expect(cityStations(slug)[0]!.km, slug).toBeLessThanOrEqual(2);
    for (const slug of Object.keys(CITY_PROFILES)) {
      const q = cityQuestions(slug, 0, today), all = q.map((x) => x.answer).join(" ");
      expect(new Set(q.map((x) => x.question)).size).toBe(q.length);
      expect(all, slug).toContain("Pas encore"); expect(all, slug).toContain("Relais VTC n'en réserve pas");
      expect(nearCities(slug).every((c) => c.slug !== slug && hasCityPage(c.slug))).toBe(true);
    }
  });
  it("articles", () => { expect([atPlace("Le Mans"), atPlace("Les Sables-d'Olonne"), atPlace("La Rochelle")]).toEqual(["au Mans", "aux Sables-d'Olonne", "à La Rochelle"]); });
});
