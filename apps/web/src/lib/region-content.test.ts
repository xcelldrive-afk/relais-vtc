import { inMetropolitanFrance, REGIONS, TRANSPORT_HUBS } from "@relais/shared";
import { describe, expect, it } from "vitest";
import { SHAPES } from "./france-map";
import { neighbours } from "./france-map-neighbours";
import { spread } from "@/components/region-map";
import { EVENTS, eventsOf, eventWhen, hasDates, IATA, regionFaq, regionHubs, searchItems, TIPS } from "./region-content";

const today = "2026-12-28";
describe("contenu des régions", () => {
  it("chaque région a son contour, son repère et au moins quatre événements", () => {
    for (const r of REGIONS) {
      expect(SHAPES[r.code], r.slug).toBeDefined();
      expect(TIPS[r.slug]!.length, r.slug).toBeGreaterThan(90);
      expect(eventsOf(r.slug, today).length, r.slug).toBeGreaterThanOrEqual(4);
    }
    expect(new Set(Object.values(TIPS)).size).toBe(REGIONS.length);
  });
  it("événements situés en France, dates bien formées, dans le bon ordre", () => {
    for (const x of EVENTS) {
      expect(REGIONS.some((r) => r.slug === x.region), x.name).toBe(true);
      expect(inMetropolitanFrance({ lat: x.lat, lon: x.lon }), x.name).toBe(true);
      if (x.start) { expect(x.start).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(x.end! >= x.start, x.name).toBe(true); }
      if (x.url) expect(x.url).toMatch(/^https:\/\//);
    }
  });
  it("une date passée laisse la place au mois habituel, et l'événement repasse en fin de liste", () => {
    const mans = EVENTS.find((x) => x.name === "24 Heures du Mans")!;
    expect(eventWhen(mans, today)).toBe("Du 9 au 13 juin 2027");
    expect(eventWhen(EVENTS.find((x) => x.name === "Festival interceltique")!, today)).toBe("Du 30 juillet au 8 août 2027");
    expect(hasDates(mans, "2027-06-14")).toBe(false);
    expect(eventWhen(mans, "2027-06-14")).toBe("Mi-juin");
    expect(eventsOf("pays-de-la-loire", "2027-06-21")[0]!.name).toBe("Le Voyage à Nantes");
  });
  it("chaque aéroport a son code, chaque région annonce son vrai nombre de chauffeurs", () => {
    for (const h of TRANSPORT_HUBS.filter((x) => x.kind === "aeroport")) expect(IATA[h.slug], h.slug).toMatch(/^[A-Z]{3}$/);
    const r = REGIONS.find((x) => x.slug === "bretagne")!;
    const text = (n: number) => regionFaq(r, n, today).map((f) => f.answer).join(" ");
    expect(text(0)).toContain("Pas encore");
    expect(text(0)).not.toContain("réservables aujourd'hui");
    expect(text(3)).toContain("3 chauffeurs y sont réservables");
    expect(regionHubs(r).airports[0]!.note).toMatch(/^RNS, à \d+ km de la gare de Rennes/);
  });
  it("la recherche trouve régions, codes d'aéroport et événements", () => {
    const find = (q: string) => searchItems().filter((i) => i.key.includes(q)).map((i) => i.href);
    expect(find("cdg")).toEqual(["/chauffeurs/region/ile-de-france#aeroport-paris-charles-de-gaulle"]);
    expect(find("hellfest")[0]).toBe("/chauffeurs/region/pays-de-la-loire#evenements");
    expect(find("part dieu")[0]).toContain("auvergne-rhone-alpes#gare-lyon-part-dieu");
  });
  it("fin décembre, un rendez-vous de début décembre passe après janvier", () => {
    expect(eventsOf("bretagne", today).at(-1)!.name).toBe("Trans Musicales");
    expect(eventsOf("bretagne", "2026-12-02")[0]!.name).toBe("Trans Musicales");
    expect(eventsOf("grand-est", "2026-12-12")[0]!.name).toBe("Marché de Noël");
  });
  it("noms de gares complets, régions voisines réelles, repères écartés", () => {
    const pdl = REGIONS.find((r) => r.slug === "pays-de-la-loire")!;
    expect(regionFaq(pdl, 0, today, true).map((f) => f.answer).join(" ")).toContain("confirmée dès la réservation");
    expect(regionFaq(pdl, 0, today).find((f) => f.question.includes("gares"))!.answer).toContain("Le Mans");
    expect(neighbours(pdl).map((r) => r.slug)).toContain("bretagne");
    const [a, b] = spread([{ x: 0, y: 0 }, { x: 1, y: 0 }], 10) as [{ x: number; y: number }, { x: number; y: number }];
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(9.9);
  });
});
