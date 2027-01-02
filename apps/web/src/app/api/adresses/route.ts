import { NextResponse, type NextRequest } from "next/server";
import { byDistance, distanceMeters, validPoint, validSession, validPlaceId, type Point, type Place, type GoogleSuggestion } from "@/lib/address-search";
import { createLimiter, clientKey } from "@/lib/rate-limit";
import {approximateOrigin} from "@/lib/address-consent";
import {suggest} from "@/lib/addresses/suggest";
export type { Place };
type Feature = { geometry?: { coordinates?: [number, number] }; properties?: Record<string, unknown> };
const limit = createLimiter({max:90,windowMs:600_000});
const detailLimit = createLimiter({max:30,windowMs:600_000});
const response = (data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const googleKey=()=>process.env.RELAIS_GOOGLE_PLACES_ENABLED==="1" ? process.env.GOOGLE_PLACES_API_KEY?.trim() : undefined;
function labelOf(p:Record<string,unknown>):string|null {
  if(typeof p.label==="string")return p.label;
  const name=Array.isArray(p.toponym)?p.toponym[0]:(p.toponym??p.name);
  const city=Array.isArray(p.city)?p.city[0]:p.city;
  if(typeof name!=="string")return null;
  return typeof city==="string"&&!name.includes(city)?`${name}, ${city}`:name;
}
async function ign(q:string,near:Point|null):Promise<Place[]|null>{
  const url=new URL("https://data.geopf.fr/geocodage/search");
  url.searchParams.set("q",q);url.searchParams.set("limit","12");url.searchParams.set("index","address,poi");
  if(near){url.searchParams.set("lat",String(near.lat));url.searchParams.set("lon",String(near.lon));}
  try {
    const res=await fetch(url,{headers:{accept:"application/json"},signal:AbortSignal.timeout(3500),cache:"no-store"});
    if(!res.ok)throw Error("ign");
    const data=await res.json() as {features?:Feature[]};const seen=new Set<string>();const places:Place[]=[];
    for(const f of data.features??[]){
      const c=f.geometry?.coordinates,p=f.properties??{},label=labelOf(p),point={lon:c?.[0],lat:c?.[1]};
      if(!validPoint(point)||!label||seen.has(label))continue;
      seen.add(label);places.push({...point,label,kind:p._type==="poi"?"poi":"address"});
    }
    return places;
  }catch{console.error("[adresses] géocodage IGN indisponible");return null;}
}
/** `origin` : position donnée par la personne, la distance s'affiche. `near` : l'autre lieu du trajet, pour classer seulement. */
async function search(q:string,origin:Point|null=null,near:Point|null=null){
  const found=await suggest(q,origin??near,ign);
  if(!found)return response({places:[],erreur:"Recherche d'adresses momentanément indisponible"},502);
  return response({places:origin?found.places.map((p)=>({...p,distanceMeters:distanceMeters(origin,p)})):found.places,provider:"ign",...(found.approx?{approx:true}:{})});
}
async function google(q:string,key:string,token:string,origin?:Point){
  const center=origin?{latitude:origin.lat,longitude:origin.lon}:undefined;
  const res=await fetch("https://places.googleapis.com/v1/places:autocomplete",{
    method:"POST",cache:"no-store",signal:AbortSignal.timeout(3000),headers:{"Content-Type":"application/json","X-Goog-Api-Key":key,"X-Goog-FieldMask":"suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.distanceMeters"},
    body:JSON.stringify({input:q,languageCode:"fr",includedRegionCodes:["fr"],sessionToken:token,...(center?{origin:center,locationBias:{circle:{center,radius:50000}}}:{})}),
  });
  if(!res.ok)throw Error("google");
  const data=await res.json() as {suggestions?:{placePrediction?:{placeId?:unknown;text?:{text?:unknown};distanceMeters?:unknown}}[]};
  const places:GoogleSuggestion[]=[];const seen=new Set<string>();
  for(const s of data.suggestions??[]){const p=s.placePrediction;if(!p||!validPlaceId(p.placeId)||typeof p.text?.text!=="string"||seen.has(p.placeId))continue;seen.add(p.placeId);
    places.push({provider:"google",placeId:p.placeId,label:p.text.text,...(origin&&typeof p.distanceMeters==="number"&&Number.isFinite(p.distanceMeters)&&p.distanceMeters>=0?{distanceMeters:p.distanceMeters}:{})});}
  return origin?byDistance(places).slice(0,5):places.slice(0,5);
}
/** Compatibility: legacy GET uses IGN only. No position in URL. */
export async function GET(req:NextRequest){
  const q=req.nextUrl.searchParams.get("q")?.trim()??"";
  if(q.length<3||q.length>200)return response({places:[]});
  if(!limit(clientKey(req.headers)))return response({places:[],erreur:"Trop de recherches. Réessayez dans quelques minutes."},429);
  return search(q);
}
export async function POST(req:NextRequest){
  let body:Record<string,unknown>;try{body=await req.json();if(!body||typeof body!=="object")throw Error();}catch{return response({places:[],erreur:"Requête invalide"},400);}
  const q=typeof body.q==="string"?body.q.trim():"";
  if(q.length<3||q.length>200)return response({places:[]});
  if(!limit(clientKey(req.headers)))return response({places:[],erreur:"Trop de recherches. Réessayez dans quelques minutes."},429);
  const origin=approximateOrigin(body.origin)??undefined;
  const key=googleKey();
  if(key&&validSession(body.sessionToken)&&body.ignOnly!==true){try{const places=await google(q,key,body.sessionToken,origin);if(places.length)return response({places,provider:"google"});}catch{console.warn("[adresses] Google Places indisponible, repli IGN");}}
  return search(q,origin??null,approximateOrigin(body.near));
}
/** Selected prediction only; no mass Place Details requests. */
export async function PUT(req:NextRequest){
  let body:Record<string,unknown>;try{body=await req.json();if(!body||typeof body!=="object")throw Error();}catch{return response({erreur:"Requête invalide"},400);}
  const key=googleKey();if(!key||!validPlaceId(body.placeId)||!validSession(body.sessionToken))return response({erreur:"Lieu invalide"},400);
  if(!detailLimit(clientKey(req.headers)))return response({erreur:"Trop de recherches. Réessayez dans quelques minutes."},429);
  try{
    const url=new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(body.placeId)}`);url.searchParams.set("languageCode","fr");url.searchParams.set("sessionToken",body.sessionToken);
    const res=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(3500),headers:{"X-Goog-Api-Key":key,"X-Goog-FieldMask":"formattedAddress,location,types"}});
    if(!res.ok)throw Error();
    const data=await res.json() as {formattedAddress?:unknown;location?:{latitude?:number;longitude?:number};types?:string[]};
    const point={lat:data.location?.latitude,lon:data.location?.longitude};
    if(!validPoint(point)||typeof data.formattedAddress!=="string"||!data.formattedAddress)throw Error();
    return response({place:{...point,label:data.formattedAddress,kind:data.types?.includes("street_address")?"address":"poi"}});
  }catch{console.warn("[adresses] détail Google indisponible");return response({erreur:"Ce lieu ne peut pas être confirmé pour l'instant."},502);}
}
