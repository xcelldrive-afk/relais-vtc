import { bookingPlace, cityBySlug, RESERVED_SLUGS } from "@relais/shared";
import { describe, expect, it } from "vitest";
import { CITY_ALIASES, CITY_GUIDES } from "./city-guides";
import { choiceGuides, GUIDES } from "./guides";
import { PARTNER_FAQ, PARTNER_PROFILES, PARTNER_STEPS } from "./partners-content";
import { roadDuration, roadKm } from "./road-format";
import { fitTitle } from "./seo-paths";
import { tripPlaces, TRIPS, tripsByRegion } from "./trips";

const cityText = (g: (typeof CITY_GUIDES)[string]) => [g.lead, ...g.facts.map((f) => f.text), ...g.faq.map((f) => f.answer)];
const tripText = (t: (typeof TRIPS)[number]) => [t.lead, ...t.facts.map((f) => f.text), ...t.faq.map((f) => f.answer)];
const guideText = (g: (typeof GUIDES)[number]) => [g.answer, g.description, ...g.parts.flatMap((p) => [p.text ?? "", ...(p.items ?? []), ...(p.table?.rows.map((r) => r.join(" : ")) ?? [])]), ...g.faq.map((f) => f.answer)].filter(Boolean);
const TARIFFS = new Set(GUIDES.filter((g) => g.tariffs).flatMap(guideText));
const all = [...Object.values(CITY_GUIDES).flatMap(cityText), ...TRIPS.flatMap(tripText), ...GUIDES.flatMap(guideText)];

describe("contenus du Grand Ouest et guides", () => {
  it("neuf villes connues, avec sources publiques, date et trajets calculables", () => {
    expect(Object.keys(CITY_GUIDES)).toHaveLength(9);
    for (const [slug, g] of Object.entries(CITY_GUIDES)) {
      expect(cityBySlug(slug), slug).toBeTruthy();
      expect(g.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(g.sources.length, slug).toBeGreaterThan(0);
      for (const [a, b] of g.roads) expect(bookingPlace(a) && bookingPlace(b), `${a} ${b}`).toBeTruthy();
    }
    for (const to of Object.values(CITY_ALIASES)) expect(CITY_GUIDES[to]).toBeTruthy();
  });
  it("aucune phrase copiée d'une page à l'autre", () => {
    expect(all.filter((x, i) => all.indexOf(x) !== i)).toEqual([]);
  });
  it("ni prix inventé, ni promesse, ni superlatif", () => {
    // Seuls montants permis : l'attente (règle de l'appli) et l'amende citée par Service Public.
    for (const t of [...all, ...PARTNER_FAQ.map((f) => f.answer), ...PARTNER_PROFILES.flatMap((p) => p.today), ...PARTNER_STEPS.map((s) => s[1])]) {
      if (!TARIFFS.has(t)) expect(t.replace(/10,00\s€ par tranche/g, "").replace("135 €", ""), t).not.toMatch(/\d\s?€/);
      expect(t).not.toMatch(/meilleur|n°\s?1|garanti|toujours disponible|24\s?h\/24|leader|pas cher/i);
      expect(t).not.toMatch(/—/);
    }
  });
  it("toutes les sources sont en https, sur le site d'origine", () => {
    for (const s of [...Object.values(CITY_GUIDES), ...TRIPS, ...GUIDES].flatMap((x) => x.sources)) expect(s.url).toMatch(/^https:\/\/([a-z0-9-]+\.)*(sncf|sncf\.com|sncf-connect\.com|ouigo\.com|aeroport\.fr|aeroport\.bzh|labaule\.fr|gouv\.fr|justice\.fr|pont-iledere\.fr|parisjetaime\.com|visitparisregion\.com|aeroportparisbeauvais\.com|lyonaeroports\.com|lyon\.fr|eurostar\.com|altibus\.com|sainttropeztourisme\.com|toulouse-tourisme\.com|ot-montsaintmichel\.com|bretagne\.bzh|claudemonetgiverny\.fr|cci\.corsica|uber\.com|booking\.com|puydufou\.com|portovecchio-tourisme\.corsica)\//);
  });
  it("trajets : deux lieux différents, une ville de départ connue, une région, des textes qui tiennent", () => {
    // Liste choisie : au-delà, on ferait des pages par couple de villes.
    expect(TRIPS.length).toBeLessThanOrEqual(35);
    expect(new Set(TRIPS.map((t) => t.slug)).size).toBe(TRIPS.length);
    expect(tripsByRegion().flatMap((g) => g.trips).length).toBe(TRIPS.length);
    for (const t of TRIPS) {
      expect(t.facts.length, t.slug).toBeGreaterThanOrEqual(3); expect(t.faq.length, t.slug).toBeGreaterThanOrEqual(2); expect(t.sources.length, t.slug).toBeGreaterThan(0);
      expect(t.lead.length, t.slug).toBeLessThanOrEqual(170); expect(t.slug.length, t.slug).toBeLessThanOrEqual(60);
      expect(fitTitle(`${t.title} : durée et conseils`, t.title).length, t.slug).toBeLessThanOrEqual(62); expect(`VTC ${t.name}`.length, t.slug).toBeLessThanOrEqual(62);
      // Ni prix ni promesse écrits à la main.
      expect(tripText(t).join(" "), t.slug).not.toMatch(/\d\s?€|euros|garanti(?! l)|toujours disponible/); const p = tripPlaces(t); expect(p.from.label).not.toBe(p.to.label); expect(cityBySlug(t.city), t.slug).toBeTruthy(); }
    expect(RESERVED_SLUGS.has("guides") && RESERVED_SLUGS.has("trajets") && RESERVED_SLUGS.has("partenaires")).toBe(true);
  });
  it("guides : réponse courte, titre et description qui tiennent dans un résultat", () => {
    expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(GUIDES.length);
    for (const g of GUIDES) {
      expect(g.answer.length, g.slug).toBeLessThanOrEqual(300);
      expect(fitTitle(g.seoTitle ?? g.title).length, g.slug).toBeLessThanOrEqual(62);
      expect(g.description.length, g.slug).toBeGreaterThan(90);
      expect(g.description.length, g.slug).toBeLessThanOrEqual(175);
      expect(g.title.endsWith("?"), g.slug).toBe(true);
    }
  });
  it("tarifs des taxis : seulement les montants publiés par Service Public, avec cette source", () => {
    const official = ["8", "4,48", "1,30", "42,15", "56", "65", "45", "36", "32", "85", "95", "47", "4", "7", "5,50", "2", "25"];
    for (const g of GUIDES.filter((x) => x.tariffs)) {
      expect(g.sources.some((s) => s.url.includes("service-public.gouv.fr"))).toBe(true);
      for (const [, n] of guideText(g).join(" ").matchAll(/([\d,]+)\s€/g)) expect(official, n).toContain(n);
    }
  });
  it("taxi et Uber : on compare, on ne se fait pas passer pour eux", () => {
    const text = (slug: string) => guideText(GUIDES.find((g) => g.slug === slug)!).join(" ");
    for (const s of ["prix-taxi", "taxi-pres-de-moi", "taxi-aeroport", "taxi-gare"]) expect(text(s), s).toMatch(/réserve des VTC, pas des taxis/);
    expect(text("prix-uber")).toContain("sans lien avec Uber"); expect(text("alternative-uber")).toContain("marques de leurs propriétaires");
    expect(choiceGuides().every(Boolean)).toBe(true); expect(choiceGuides(3)).toHaveLength(3);
  });
  it("durées arrondies à cinq minutes", () => {
    expect([roadDuration(60), roadDuration(1500), roadDuration(3900), roadDuration(7200)]).toEqual(["5 min", "25 min", "1 h 05", "2 h"].map((x) => x.replace(/ /g, "\u00a0")));
    expect(roadKm(72_400)).toBe("72\u00a0km");
  });
});
