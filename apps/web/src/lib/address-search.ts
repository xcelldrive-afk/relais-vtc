export type Point = { lat: number; lon: number };
export type Place = Point & { label: string; kind: "address" | "poi"; distanceMeters?: number; /** Reconnu par nos listes, même si son nom diffère : « mairie » pour un hôtel de ville. */ match?: true };
export type GoogleSuggestion = { provider: "google"; placeId: string; label: string; distanceMeters?: number };
export type Suggestion = Place | GoogleSuggestion;
export function validPoint(value: unknown): value is Point {
  if (!value || typeof value !== "object") return false;
  const {lat,lon}=value as Point;
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat)<=90 && Math.abs(lon)<=180;
}
export function distanceMeters(a: Point,b: Point): number {
  const rad=(d:number)=>d*Math.PI/180;
  const h=Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;
  return Math.round(6371000*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h)))));
}
export function byDistance<T extends {distanceMeters?:number}>(items:T[]):T[] {
  return [...items].sort((a,b)=>(a.distanceMeters??Infinity)-(b.distanceMeters??Infinity));
}
export function isGoogleSuggestion(s:Suggestion):s is GoogleSuggestion {return "provider" in s && s.provider==="google";}
export function validSession(s:unknown):s is string {return typeof s==="string" && /^[a-zA-Z0-9_-]{1,36}$/.test(s);}
export function validPlaceId(id:unknown):id is string {return typeof id==="string" && /^[a-zA-Z0-9_-]{1,250}$/.test(id);}
