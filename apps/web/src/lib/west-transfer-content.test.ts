import { describe, expect, it } from "vitest";
import { WEST_CONTENT, WEST_ROUTE_CARDS, WEST_TRANSFER_KEYS, WEST_TRANSFER_PATHS } from "./west-transfer-content";
import { tripBySlug, tripPlaces } from "./trips";
import { isApproved } from "./local-content";
describe("transferts aéroport Nantes, destinations Ouest",()=>{
 it("six parcours distincts, tous accessibles par le répertoire",()=>{
  expect(WEST_ROUTE_CARDS).toHaveLength(6);
  expect(new Set(WEST_ROUTE_CARDS.map(c=>c.path)).size).toBe(6);
  for(const path of WEST_TRANSFER_PATHS)expect(isApproved(path)).toBe(true);
  for(const key of WEST_TRANSFER_KEYS){const c=WEST_CONTENT[key];expect(c.choices.length).toBeGreaterThanOrEqual(2);expect(c.faq.length).toBeGreaterThanOrEqual(3);expect(c.sources.every(s=>s.url.startsWith("https://"))).toBe(true);expect(c.description.length).toBeLessThanOrEqual(165);}
  expect(new Set(Object.values(WEST_CONTENT).map(c=>c.description)).size).toBe(4);
 });
 it("deux exemples de trajets à des lieux connus avec origine aéroport",()=>{
  for(const slug of ["aeroport-nantes-atlantique-mont-saint-michel","aeroport-nantes-atlantique-puy-du-fou"]){const t=tripBySlug(slug)!;const p=tripPlaces(t);expect(t.from).toBe("aeroport-nantes-atlantique");expect(p.from.label).not.toBe(p.to.label);expect(p.to.lat).toBeGreaterThan(45);}
 });
 it("le bateau, le port et les châteaux ne sont pas inclus dans le transport",()=>{
  expect(WEST_CONTENT.fromentine.faq.map(f=>f.answer).join(" ")).toContain("Réservez et vérifiez séparément le passage maritime");
  expect(WEST_CONTENT["ports-saint-nazaire-montoir"].facts.map(f=>f.text).join(" ")).toContain("ne donne pas une autorisation");
  expect(WEST_CONTENT["chateaux-loire"].faq.map(f=>f.answer).join(" ")).toContain("ne comprend pas les entrées");
 });
});
