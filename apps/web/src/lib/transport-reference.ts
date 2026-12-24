import {TRANSPORT_LOCATIONS,type TransportKind,type TransportQuery} from "./transport-types";

export type TransportReference = Partial<TransportQuery> & {ambiguous:boolean};
export function transportDateValid(s:string):boolean{
 if(!/^20\d{2}-\d{2}-\d{2}$/.test(s))return false;
 const d=new Date(s+"T00:00:00Z");
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
}
const normalizeNumber=(s:string)=>s.trim().toUpperCase().replace(/\s+/g,"");
const validNumber=(kind:TransportKind,n:string)=>(kind==="flight"?/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/:/^\d{1,6}$/).test(n);
const validLocation=(kind:TransportKind,location:string)=>TRANSPORT_LOCATIONS[kind].some(([code])=>code===location);
export function parseTransportQuery(raw:unknown):TransportQuery|null{
 if(raw===null||typeof raw!=="object"||Array.isArray(raw))return null;
 const {kind,number,date,location,departureDate}=raw as Record<string,unknown>;
 if((kind!=="flight"&&kind!=="train")||typeof number!=="string"||typeof date!=="string"||typeof location!=="string"||!transportDateValid(date))return null;
 const n=normalizeNumber(number);
 if(!validNumber(kind,n)||!validLocation(kind,location))return null;
 if(departureDate!==undefined&&(kind!=="flight"||typeof departureDate!=="string"||!transportDateValid(departureDate)||departureDate>date))return null;
 return {kind,number:n,date,location,...(kind==="flight"&&typeof departureDate==="string"?{departureDate}:{})};
}

/** Texte lisible et sans identifiant privé, conservé dans les notes existantes. */
export function formatTransportReference(raw:TransportQuery):string{
 const q=parseTransportQuery(raw);
 if(!q)return "";
 return `[${q.kind==="flight"?"Vol":"Train"} ${q.number} | arrivée ${q.date} | ${q.location}${q.departureDate?" | départ "+q.departureDate:""}]`;
}
function kindOf(s:string):TransportKind{return s.toLowerCase()==="vol"?"flight":"train";}
export function readTransportReference(...texts:(string|null|undefined)[]):TransportReference{
 const partials:Array<Partial<TransportQuery>>=[];
 let malformed=false;
 for(const text of texts){
  if(!text)continue;
  const segments=text.split(/[·\n]/).map(s=>s.trim());
  for(let i=0;i<segments.length;i++){
   const segment=segments[i]!;
   if(/^\[(Vol|Train)\s/i.test(segment)){
    const m=segment.match(/^\[(Vol|Train)\s+([^|]+?)\s*\|\s*arrivée\s+(\d{4}-\d{2}-\d{2})\s*\|\s*([A-Z0-9]+)(?:\s*\|\s*départ\s+(\d{4}-\d{2}-\d{2}))?\]$/i);
    const q=m?parseTransportQuery({kind:kindOf(m[1]!),number:m[2],date:m[3],location:m[4]?.toUpperCase(),...(m[5]?{departureDate:m[5]}:{})}):null;
    if(q)partials.push(q);else malformed=true;
    continue;
   }
   const m=segment.match(/^(Vol|Train)\s*:?\s+(.+)$/i);
   if(!m)continue;
   const kind=kindOf(m[1]!),number=normalizeNumber(m[2]!);
   if(!validNumber(kind,number))continue;
   const day=segments[i+1],place=segments[i+2];
   const location=TRANSPORT_LOCATIONS[kind].find(([code,label])=>place===label||place===code)?.[0];
   partials.push({kind,number,...(day&&transportDateValid(day)&&location?{date:day,location}:{})});
  }
 }
 if(malformed)return {ambiguous:true};
 if(!partials.length)return {ambiguous:false};
 const result:TransportReference={ambiguous:false};
 // Les informations non renseignées n'écrasent pas une référence structurée ; les conflits restent explicites.
 for(const part of partials){
  for(const field of ["kind","number","date","location","departureDate"] as const){
   const value=part[field];if(value===undefined)continue;
   if(result[field]!==undefined&&result[field]!==value)return {ambiguous:true};
   Object.assign(result,{[field]:value});
  }
 }
 return result;
}
export function transportPrefill(pickupDate:string,reference:TransportReference){
 const kind=reference.kind??"flight";
 const fallback=pickupDate.slice(0,10);
 const date=reference.date&&transportDateValid(reference.date)?reference.date:transportDateValid(fallback)?fallback:"";
 const ambiguous=reference.ambiguous;
 return {kind,number:ambiguous?"":reference.number??"",date,location:!ambiguous&&reference.location&&validLocation(kind,reference.location)?reference.location:"",
   departureDate:!ambiguous&&kind==="flight"?reference.departureDate??"":"",ambiguous,dateFromPickup:!reference.date&&!!date};
}
