import {byDistance,isGoogleSuggestion,validPlaceId,validPoint,type Point,type Place,type Suggestion} from "./address-search";

/** Only this reduced precision leaves the browser for the proximity search. */
export function approximateOrigin(v:unknown):Point|null{
 if(!validPoint(v))return null;
 return {lat:Math.round(v.lat*1000)/1000,lon:Math.round(v.lon*1000)/1000};
}
export function createProximityGate(){
 let current=0;
 return {begin:()=>++current,cancel:()=>{current++;},active:(n:number)=>n===current};
}
export function addressSearchScope(query:string,origin:Point|null,ignOnly:boolean){
 return JSON.stringify([query.trim(),origin,ignOnly]);
}
type Dict=Record<string,unknown>;
const obj=(v:unknown):Dict|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Dict:null;
const label=(v:unknown):v is string=>typeof v==="string"&&v.trim().length>0&&v.length<=500;
const distance=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
export function decodePlace(v:unknown):Place|null{
 const p=obj(v);
 if(!p)return null;
 const point={lat:p.lat,lon:p.lon};
 if(!validPoint(point)||!label(p.label)||(p.kind!=="address"&&p.kind!=="poi"))return null;
 return {label:p.label,lat:point.lat,lon:point.lon,kind:p.kind};
}
export function decodeAddressResponse(v:unknown,nearby:boolean):{places:Suggestion[];provider:"ign"|"google"|null;error:string|null;approx?:boolean}{
 const raw=obj(v);
 const provider:"google"|"ign"|null=raw?.provider==="google"?"google":raw?.provider==="ign"?"ign":null;
 const unavailable={places:[],provider,error:"Recherche d’adresses indisponible"};
 if(!raw||!Array.isArray(raw.places))return unavailable;
 if(typeof raw.erreur==="string"&&raw.erreur.trim()&&raw.erreur.length<=200)return {places:[],provider,error:raw.erreur};
 const seen=new Set<string>(),places:Suggestion[]=[];
 for(const rawPlace of raw.places.slice(0,20)){
  const p=obj(rawPlace);if(!p)continue;
  const google=p.provider==="google";
  if((provider==="ign"&&google)||(provider==="google"&&!google))continue;
  const item:Suggestion|null=google?(validPlaceId(p.placeId)&&label(p.label)?{provider:"google",placeId:p.placeId,label:p.label}:null):decodePlace(p);
  if(!item)continue;
  const key=isGoogleSuggestion(item)?item.placeId:JSON.stringify([item.label,item.lat,item.lon]);
  if(seen.has(key))continue;seen.add(key);
  places.push({...item,...(p.match===true&&!google?{match:true as const}:{}),...(nearby&&distance(p.distanceMeters)?{distanceMeters:p.distanceMeters}:{})});
 }
 if(raw.places.length>0&&places.length===0)return unavailable;
 // L'ordre du serveur est gardé : le bon lieu d'abord, puis le plus proche.
 return {places:(nearby&&provider!=="ign"?byDistance(places):places).slice(0,5),provider,error:null,...(raw.approx===true&&places.length>0?{approx:true}:{})};
}
