import { describe,it,expect } from "vitest";
import { CITIES,DEPARTMENTS,TRANSPORT_HUBS } from "@relais/shared";
import { cityAirportLinks,departmentAirportLinks,relatedAirportLinks,contextualGuides,distinctInternalLinks } from "./internal-links";
import { hasCityPage } from "./city-view";
import { regionalAirportPath } from "./regional-airport-content";
import { GUIDES } from "./guides";
const validAirports=new Set(TRANSPORT_HUBS.filter(h=>h.kind==="aeroport").map(h=>regionalAirportPath(h.slug)));
describe("maillage contextuel",()=>{
 it("aéroports liés depuis toutes les villes éditoriales et départements",()=>{
  for(const c of CITIES.filter(c=>hasCityPage(c.slug))){const links=cityAirportLinks(c.slug);expect(links,c.slug).toHaveLength(2);expect(links.every(l=>validAirports.has(l.href))).toBe(true);}
  for(const d of DEPARTMENTS){const links=departmentAirportLinks(d.code);expect(links.length,d.code).toBeGreaterThanOrEqual(3);expect(links.every(l=>validAirports.has(l.href))).toBe(true);}
 });
 it("les aéroports proposent leur région sans lien circulaire vers eux-mêmes",()=>{
  for(const h of TRANSPORT_HUBS.filter(h=>h.kind==="aeroport")){const links=relatedAirportLinks(h,false);expect(links.some(l=>l.href.startsWith("/chauffeurs/region/")),h.slug).toBe(true);expect(links.some(l=>l.href===regionalAirportPath(h.slug))).toBe(false);expect(new Set(links.map(l=>l.href)).size).toBe(links.length);}
 });
 it("les guides sont associés par besoin et sans lien vers eux-mêmes",()=>{
  for(const g of GUIDES){const related=contextualGuides(g.slug);expect(related).toHaveLength(3);expect(related.map(x=>x.slug)).not.toContain(g.slug);}
  expect(contextualGuides("taxi-aeroport").map(g=>g.slug)).toContain("transfert-aeroport-booking");
  expect(distinctInternalLinks([{href:"/a",label:"a"},{href:"/a",label:"dup"},{href:"/b",label:"b"}],"/b")).toEqual([{href:"/a",label:"a"}]);
 });
});
