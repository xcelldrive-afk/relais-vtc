import { cityBySlug, crowKm, departmentByCode, hubDepartment, hubsOfRegion, regionOfDepartment, type Hub } from "@relais/shared";
import { cityAirports, cityPath, hasCityPage } from "./city-view";
import { airportsNear } from "./department-view";
import { guideBySlug, GUIDES, type Guide } from "./guides";
import { regionalAirportPath } from "./regional-airport-content";
import { departmentPath } from "./seo-paths";
import { regionPath } from "./region-content";

export type InternalLink={href:string;label:string;detail?:string};
export function distinctInternalLinks(links:InternalLink[],self?:string):InternalLink[]{
 const seen=new Set<string>();
 return links.filter(l=>{if(!l.href.startsWith("/")||l.href===self||seen.has(l.href))return false;seen.add(l.href);return true;});
}
function airportLinks(hubs:(Hub&{km:number})[]):InternalLink[]{
 return distinctInternalLinks(hubs.flatMap(h=>{const href=regionalAirportPath(h.slug);return href?[{href,label:h.name,detail:`${h.km} km à vol d’oiseau · guide des transferts`}]:[];}));
}
/** Des liens géographiques exacts, sans suggérer que le service est disponible. */
export function cityAirportLinks(slug:string):InternalLink[]{return hasCityPage(slug)?airportLinks(cityAirports(slug)):[];}
export function departmentAirportLinks(code:string):InternalLink[]{return departmentByCode(code)?airportLinks(airportsNear(code)):[];}
export function relatedAirportLinks(hub:Hub,cityOpen:boolean):InternalLink[]{
 const d=departmentByCode(hubDepartment(hub)??undefined),city=cityBySlug(hub.citySlug),region=regionOfDepartment(d?.code);
 return distinctInternalLinks([
  ...(city&&(cityOpen||hasCityPage(city.slug))?[{href:cityPath(city.slug),label:`Arriver à ${city.name}`}]:[]),
  ...(d?[{href:departmentPath(d.slug),label:`${d.name} : gares, aéroports et destinations`}]:[]),
  ...(region?[{href:regionPath(region.slug),label:`Guide de la région ${region.name}`},...airportLinks(hubsOfRegion(region).filter(h=>h.kind==="aeroport"&&h.slug!==hub.slug).map(h=>({...h,km:crowKm(h,hub)})).sort((a,b)=>a.km-b.km).slice(0,3))]:[])
 ],regionalAirportPath(hub.slug)??undefined);
}
const themes:Record<string,string[]> = {
 "chauffeur-prive":["reserver-un-vtc","prix-vtc-frais","vtc-longue-distance"],
 "prix-taxi":["taxi-ou-vtc","prix-vtc-frais","taxi-aeroport"],
 "taxi-pres-de-moi":["taxi-ou-vtc","taxi-gare","reserver-un-vtc"],
 "taxi-aeroport":["retrouver-son-chauffeur-aeroport","transfert-aeroport-booking","retard-vol-train"],
 "taxi-gare":["retrouver-son-chauffeur-aeroport","retard-vol-train","prix-vtc-frais"],
 "prix-uber":["prix-vtc-frais","alternative-uber","taxi-ou-vtc"],
 "alternative-uber":["chauffeur-prive","taxi-ou-vtc","reserver-un-vtc"],
 "definition-vtc":["chauffeur-prive","taxi-ou-vtc","reserver-un-vtc"],
 "reserver-un-vtc":["prix-vtc-frais","bagages-vtc","retrouver-son-chauffeur-aeroport"],
 "retrouver-son-chauffeur-aeroport":["taxi-aeroport","taxi-gare","retard-vol-train"],
 "vtc-7-personnes-van":["bagages-vtc","siege-enfant-vtc","reserver-un-vtc"],
 "bagages-vtc":["vtc-7-personnes-van","siege-enfant-vtc","prix-vtc-frais"],
 "prix-vtc-frais":["prix-taxi","reserver-un-vtc","vtc-longue-distance"],
 "retard-vol-train":["taxi-aeroport","taxi-gare","retrouver-son-chauffeur-aeroport"],
 "siege-enfant-vtc":["vtc-7-personnes-van","bagages-vtc","reserver-un-vtc"],
 "taxi-ou-vtc":["taxi-aeroport","taxi-gare","prix-vtc-frais"],
 "vtc-longue-distance":["prix-vtc-frais","vtc-7-personnes-van","reserver-un-vtc"],
 "transfert-aeroport-booking":["taxi-aeroport","bagages-vtc","retard-vol-train"]
};
export function contextualGuides(slug:string):Guide[]{
 const candidates=[...(themes[slug]??["reserver-un-vtc","prix-vtc-frais","taxi-ou-vtc"]),...GUIDES.map(g=>g.slug)];
 return [...new Set(candidates)].filter(s=>s!==slug).flatMap(s=>{const g=guideBySlug(s);return g?[g]:[]}).slice(0,3);
}
