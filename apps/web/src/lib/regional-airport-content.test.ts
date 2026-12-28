import { describe,expect,it } from "vitest";
import { TRANSPORT_HUBS,hubDepartment,regionOfDepartment } from "@relais/shared";
import { IATA } from "./region-content";
import { isApproved } from "./local-content";
import { REGIONAL_AIRPORT_CONTENT,REGIONAL_AIRPORT_PATHS,regionalAirportPath,regionalAirportBySegment } from "./regional-airport-content";
describe("guides de transferts pour les aéroports régionaux",()=>{
 it("tous les aéroports autres que Nantes ont un guide et quatre destinations locales",()=>{
 const hubs=TRANSPORT_HUBS.filter(h=>h.kind==="aeroport"&&h.slug!=="aeroport-nantes-atlantique");
 expect(Object.keys(REGIONAL_AIRPORT_CONTENT).sort()).toEqual(hubs.map(h=>h.slug).sort());
 expect(REGIONAL_AIRPORT_PATHS).toHaveLength(hubs.length);
 expect(new Set(REGIONAL_AIRPORT_PATHS).size).toBe(hubs.length);
 for (const h of hubs){const p=REGIONAL_AIRPORT_CONTENT[h.slug]!;expect(p.destinations).toHaveLength(4);expect(IATA[h.slug]).toBeTruthy();expect(regionOfDepartment(hubDepartment(h)),h.slug).toBeTruthy();expect(p.source.url.startsWith("https://")).toBe(true);expect(isApproved(regionalAirportPath(h.slug)!)).toBe(true);expect(regionalAirportBySegment(h.slug.slice("aeroport-".length))?.hub.slug).toBe(h.slug);}
 });
 it("les conseils et listes de destinations ne sont pas dupliqués",()=>{
 const values=Object.values(REGIONAL_AIRPORT_CONTENT);
 expect(new Set(values.map(p=>p.lead)).size).toBe(values.length);
 expect(new Set(values.map(p=>p.tip)).size).toBe(values.length);
 expect(new Set(values.map(p=>p.destinations.map(d=>d.label).join("|"))).size).toBe(values.length);
 expect(regionalAirportBySegment("inconnu")).toBeNull();
 });
});
