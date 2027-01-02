/**
 * Chauffeurs les plus proches d'un départ. La distance part de la ville et des villes que le chauffeur a choisies,
 * pour les réservations anticipées. Les offres immédiates de test utilisent rankLive séparément.
 */
import { cityBySlug, crowKm, DESTINATIONS, placeSlug, regionOfDepartment, TRANSPORT_HUBS } from "@relais/shared";
import { DEPARTMENT_DATA } from "@/lib/department-data";
import { departmentOfLabel } from "@/lib/instant";

export type Point = { lon: number; lat: number };
export type Base = { slug: string; city: string | null; department: string | null; cities: readonly string[] };
export type Near = { slug: string; km: number };

const point = ([lat, lon]: readonly [number, number]): Point => ({ lat, lon });

/** Une ville : sa gare principale ou son lieu connu, sinon la préfecture de son département. */
export function cityPoint(slug: string, department?: string | null): Point | null {
  const code = cityBySlug(slug)?.department ?? department, data = code ? DEPARTMENT_DATA[code] : undefined;
  const station = data?.stations.find(([name]) => { const s = placeSlug(name); return s === slug || s.startsWith(`${slug}-`); });
  if (station) return point([station[1], station[2]]);
  const site = data?.sites.find((s) => placeSlug(s[2]) === slug && s[3] === 0);
  if (site) return point([site[0], site[1]]);
  const hub = [...DESTINATIONS, ...TRANSPORT_HUBS].find((h) => h.citySlug === slug);
  if (hub) return { lat: hub.lat, lon: hub.lon };
  return data ? point(data.at) : null;
}

export function rankNear(pickup: Point, bases: readonly Base[], maxKm: number): Near[] {
  return bases.flatMap((b) => {
    const places = [...(b.city ? [placeSlug(b.city)] : []), ...b.cities];
    const points = places.flatMap((p) => cityPoint(p, b.department) ?? []);
    if (points.length === 0 && b.department && DEPARTMENT_DATA[b.department]) points.push(point(DEPARTMENT_DATA[b.department]!.at));
    if (points.length === 0) return [];
    const km = Math.round(Math.min(...points.map((p) => crowKm(pickup, p))));
    return km <= maxKm ? [{ slug: b.slug, km }] : [];
  }).sort((a, b) => a.km - b.km || (a.slug < b.slug ? -1 : 1));
}

/** Département du départ : code postal de l'adresse, sinon la gare ou la préfecture la plus proche. */
export function departmentAt(pickup: Point & { label: string }): string {
  const zip = departmentOfLabel(pickup.label);
  if (zip && DEPARTMENT_DATA[zip]) return zip;
  let best = "75", least = Infinity;
  for (const [code, d] of Object.entries(DEPARTMENT_DATA)) for (const p of [point(d.at), ...d.stations.map((s) => point([s[1], s[2]]))]) {
    const km = crowKm(pickup, p);
    if (km < least) { least = km; best = code; }
  }
  return best;
}

/** Tarif cherché dans cet ordre : département, région, France entière. */
export function zonesFor(department: string): string[] {
  const region = regionOfDepartment(department);
  return [`dep:${department}`, ...(region ? [`region:${region.slug}`] : []), "france"];
}

/** Disponibilité GPS explicite. Jamais de repli sur la ville pour un exercice GPS. */
export type LiveFix = Point & {slug:string;accuracy:number;recordedAt:number;available:boolean};
export const LIVE_FIX_MAX_AGE_MS=60_000;
export const LIVE_FIX_MAX_ACCURACY_M=150;
const validLivePoint=(p:Point)=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
function gpsDistanceKm(a:Point,b:Point):number {
  const rad=(d:number)=>d*Math.PI/180;
  const h=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
export function rankLive(pickup:Point, fixes:readonly LiveFix[], maxKm:number, now=Date.now()):Near[] {
  if(!validLivePoint(pickup)||!Number.isFinite(maxKm)||maxKm<0||!Number.isFinite(now))return [];
  return fixes.filter(f=>f.available===true&&validLivePoint(f)&&Number.isFinite(f.accuracy)&&f.accuracy>=0&&f.accuracy<=LIVE_FIX_MAX_ACCURACY_M&&Number.isFinite(f.recordedAt)&&f.recordedAt<=now&&now-f.recordedAt<=LIVE_FIX_MAX_AGE_MS)
    .map(f=>({slug:f.slug,km:gpsDistanceKm(pickup,f)})).filter(f=>f.km<=maxKm)
    .sort((a,b)=>a.km-b.km||(a.slug<b.slug?-1:a.slug>b.slug?1:0));
}
