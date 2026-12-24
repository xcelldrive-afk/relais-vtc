import "server-only";
import { isDriverPilot } from "./pilot-config";
import { lookupSncfOpenData } from "./sncf-open-data";

import { TRANSPORT_LOCATIONS, type TransportQuery, type TransportProvider, type TransportResult } from "./transport-types";

const record=(v:unknown):Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const arr=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
function actualDate(s:string):boolean{
 if(!/^20\d{2}-\d{2}-\d{2}$/.test(s))return false;
 const d=new Date(s+"T00:00:00Z");
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;
}
export function parseTransportQuery(raw:unknown):TransportQuery|null{
 const {kind,number,date,location,departureDate}=record(raw);
 if((kind!=="flight"&&kind!=="train")||typeof number!=="string"||typeof date!=="string"||typeof location!=="string"||!actualDate(date))return null;
 const n=number.trim().toUpperCase().replace(/\s+/g,"");
 if(!(kind==="flight"?/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/:/^\d{1,6}$/).test(n))return null;
 if(!TRANSPORT_LOCATIONS[kind].some(([code])=>code===location))return null;
 if(kind==="flight"&&departureDate!==undefined&&(typeof departureDate!=="string"||!actualDate(departureDate)||departureDate>date))return null;
 return {kind,number:n,date,location,...(kind==="flight"&&typeof departureDate==="string"?{departureDate}:{})};
}
/** Both pilot providers return French local wall-clock times for the selected French arrival point. Never infer UTC. */
function localTime(v:unknown):string|null{
 if(typeof v!=="string")return null;
 const s=v.replace(/^([0-9]{4})([0-9]{2})([0-9]{2})T([0-9]{2})([0-9]{2})([0-9]{2})?$/,"$1-$2-$3T$4:$5").replace(" ","T").replace(/\.\d{3}$/,"");
 if(!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(s)||!actualDate(s.slice(0,10)))return null;
 return s.slice(0,16);
}
type Found=Extract<TransportResult,{status:"found"}>;
function selectUnique(matches:Found[],provider:TransportProvider):TransportResult{
 const unique=[...new Map(matches.map(m=>[JSON.stringify(m),m])).values()];
 return unique.length===1?unique[0]!: {status:unique.length?"ambiguous":"not_found",provider};
}
export function parseFlightArrivals(raw:unknown,q:TransportQuery):TransportResult{
 const provider="airlabs";
 const body=record(raw);
 if(body.error||!Array.isArray(body.response))return {status:"unavailable",provider};
 const matches:Found[]=[];
 for(const rawRow of arr(body.response)){
  const row=record(rawRow),scheduled=localTime(row.arr_time);
  if(row.flight_iata!==q.number||row.arr_iata!==q.location||scheduled?.slice(0,10)!==q.date)continue;
  // The documented free plan grants scheduled local times, not reliable status/ETA.
  matches.push({status:"found",provider,scheduled,estimated:null,actual:null,quality:"scheduled",transportStatus:null});
 }
 return selectUnique(matches,provider);
}
export function parseRailArrivals(raw:unknown,q:TransportQuery):TransportResult{
 const provider="sncf",body=record(raw);
 if(body.error||!Array.isArray(body.arrivals))return {status:"unavailable",provider};
 const matches:Found[]=[];
 for(const item of arr(body.arrivals)){
  const row=record(item),info=record(row.display_informations),times=record(row.stop_date_time);
  if(info.trip_short_name!==q.number&&info.headsign!==q.number)continue;
  const actual=localTime(times.arrival_date_time),base=localTime(times.base_arrival_date_time);
  const realtime=times.data_freshness==="realtime"&&!!actual&&!!base;
  const scheduled=base??actual;
  if(!scheduled||scheduled.slice(0,10)!==q.date)continue;
  matches.push({status:"found",provider,scheduled,estimated:realtime?actual:null,actual:null,quality:realtime?"realtime":"scheduled",transportStatus:null});
 }
 return selectUnique(matches,provider);
}
export function parseFlightByteArrival(raw:unknown,q:TransportQuery):TransportResult{
 const provider="flightbyte",body=record(raw),arrival=record(body.arrival),airport=record(arrival.airport),times=record(arrival.times);
 if(body.error)return {status:"unavailable",provider};
 // Exact marketed flight or documented codeshare, departure date and destination.
 const refs=[body.carrierCode===undefined?"":String(body.carrierCode)+String(body.flightNumber),...arr(body.codeshares).map(x=>{const c=record(x);return String(c.carrier)+String(c.flightNumber);})];
 const time=(field:string)=>localTime(record(times[field]).local);
 const scheduled=time("scheduledGate");
 if(!refs.includes(q.number)||body.date!==(q.departureDate??q.date)||airport.iata!==q.location||scheduled?.slice(0,10)!==q.date)return {status:"not_found",provider};
 const status=record(body.status),estimated=time("estimatedGate"),actual=time("actualGate");
 // Use only known booleans and phases; no free-form provider content or inferred cancellation.
 const transportStatus=status.cancelled===true?"cancelled":status.diverted===true?"diverted":status.delayed===true?"delayed":actual?"arrived":status.phase==="en_route"?"en_route":null;
 return {status:"found",provider,scheduled,estimated,actual,quality:estimated||actual||transportStatus?"realtime":"scheduled",transportStatus};
}
type Env=Record<string,string|undefined>;
export async function lookupTransportArrival(q:TransportQuery,env:Env,fetcher:typeof fetch=fetch):Promise<TransportResult>{
 const provider=q.kind==="flight"?(env.RELAIS_PILOT_FLIGHTBYTE_KEY?.trim()?"flightbyte":"airlabs"):"sncf";
 const key=(provider==="flightbyte"?env.RELAIS_PILOT_FLIGHTBYTE_KEY:provider==="airlabs"?env.RELAIS_PILOT_AIRLABS_KEY:env.RELAIS_PILOT_SNCF_KEY)?.trim();
 if(!isDriverPilot(env)||env.VERCEL_ENV!=="preview"||env.RELAIS_PILOT_TRANSPORT_LOOKUP!=="1")return {status:"disabled",provider};
 if(provider==="sncf"&&!key&&env.RELAIS_PILOT_SNCF_OPEN_DATA==="1")return lookupSncfOpenData(q,fetcher);
 if(!key)return {status:"disabled",provider};
 // Fixed, documented hosts only; secrets never returned or logged.
 const url=provider==="flightbyte"?new URL("https://api.flightbyte.dev/v1/flights/"+q.number.slice(0,2)+"/"+q.number.slice(2)+"/"+(q.departureDate??q.date)):provider==="airlabs"?new URL("https://airlabs.co/api/v9/schedules"):new URL("https://api.sncf.com/v1/coverage/sncf/stop_areas/stop_area:SNCF:SA:"+q.location+"/arrivals");
 const headers:Record<string,string>={accept:"application/json"};
 if(provider==="flightbyte"){
  headers["x-api-key"]=key;url.searchParams.set("destination",q.location);
 }else if(provider==="airlabs"){
  url.searchParams.set("flight_iata",q.number);url.searchParams.set("arr_iata",q.location);
  url.searchParams.set("_fields","flight_iata,arr_iata,arr_time");url.searchParams.set("limit","50");url.searchParams.set("api_key",key);
 }else{
  headers.authorization="Basic "+Buffer.from(key+":").toString("base64");
  url.searchParams.set("from_datetime",q.date.replace(/-/g,"")+"T000000");
  url.searchParams.set("duration","86400");url.searchParams.set("count","200");
  url.searchParams.set("data_freshness","realtime");url.searchParams.set("disable_geojson","true");
 }
 try{
  const res=await fetcher(url,{headers,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(4500)});
  if(res.status===429||res.status===402)return {status:"quota",provider};
  if(res.status===404)return {status:"not_found",provider};
  if(!res.ok)return {status:"unavailable",provider};
  const data:unknown=await res.json();
  return provider==="flightbyte"?parseFlightByteArrival(data,q):provider==="airlabs"?parseFlightArrivals(data,q):parseRailArrivals(data,q);
 }catch{return {status:"unavailable",provider};}
}
