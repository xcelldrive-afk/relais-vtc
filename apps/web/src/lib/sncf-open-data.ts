import "server-only";
import { SaxesParser } from "saxes";
import type { TransportQuery, TransportResult } from "./transport-types";

const PROVIDER = "sncf-open-data" as const;
const FEED_URL = "https://proxy.transport.data.gouv.fr/resource/sncf-siri-lite-estimated-timetable";
const NAMESPACE = "http://www.siri.org.uk/siri";
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_AGE = 5 * 60_000;
const JOURNEY = "Siri/ServiceDelivery/EstimatedTimetableDelivery/EstimatedJourneyVersionFrame/EstimatedVehicleJourney";
const CALLS = ["EstimatedCalls/EstimatedCall", "RecordedCalls/RecordedCall"] as const;
const fields = ["StopPointRef", "AimedArrivalTime", "ExpectedArrivalTime", "ActualArrivalTime", "PredictionInaccurate", "Cancellation"] as const;
type Call = Partial<Record<(typeof fields)[number], string>>;
type Journey = { number: string[]; mode?: string; recorded?: string; monitored?: string; inaccurate?: string; cancelled?: string; calls: Call[] };
type Found = Extract<TransportResult, { status: "found" }>;
const paris = new Intl.DateTimeFormat("en-CA", {timeZone:"Europe/Paris", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23"});
function timestamp(value?:string):number|null {
 if (!value || !/^20\d{2}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.test(value)) return null;
 const calendar = new Date(value.slice(0,10)+"T00:00:00Z");
 if (!Number.isFinite(calendar.getTime()) || calendar.toISOString().slice(0,10) !== value.slice(0,10)) return null;
 const parsed = Date.parse(value); return Number.isFinite(parsed) ? parsed : null;
}
function local(value?: string):string|null {
 const n=timestamp(value); if(n===null) return null;
 const parts=Object.fromEntries(paris.formatToParts(n).filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
 return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
function fresh(value:string|undefined,now:number) {
 const n=timestamp(value); return n!==null && n <= now+60_000 && n >= now-MAX_AGE;
}

/** Strict, namespace-aware streaming reader. A bad or truncated feed never produces a result. */
async function readSiri(response:Response,q:TransportQuery,now:number):Promise<TransportResult>{
 if (!response.body || Number(response.headers.get("content-length"))>MAX_BYTES) return {status:"unavailable",provider:PROVIDER};
 const reader=response.body.getReader(), decoder=new TextDecoder("utf-8", {fatal:true});
 const stack:{name:string;text:string}[]=[];
 const matches:Found[]=[];
 let frame:Journey|null=null, call:Call|null=null, feedTime:string|undefined, seenDelivery=false, size=0;
 const parser=new SaxesParser({xmlns:true,position:false});
 const path=()=>stack.map(n=>n.name).join("/");
 const append=(data:string)=>{const entry=stack.at(-1); if(!entry)return;if(entry.text.length+data.length>1024)throw new Error("Champ XML trop long"); entry.text+=data;};
 const one=(previous:string|undefined,value:string)=>{if(previous!==undefined)throw new Error("Champ SIRI en double");return value;};
 parser.on("doctype",()=>{throw new Error("DTD interdit");});
 parser.on("error",()=>{throw new Error("XML invalide");});
 parser.on("opentag",tag=>{
  if(stack.length>=32) throw new Error("XML profond");
  stack.push({name:tag.uri===NAMESPACE?tag.local:"?",text:""});
  const p=path();
  if(p==="Siri/ServiceDelivery/EstimatedTimetableDelivery") seenDelivery=true;
  if(p===JOURNEY){frame={number:[],calls:[]};call=null;}
  if(frame && CALLS.some(c=>p===`${JOURNEY}/${c}`))call={};
 });
 parser.on("text",append);parser.on("cdata",append);
 parser.on("closetag",()=>{
  const p=path(), value=stack.pop()!.text.trim();
  if(p==="Siri/ServiceDelivery/ResponseTimestamp"){if(feedTime!==undefined)throw new Error("Dates en double");feedTime=value;}
  if(!frame)return;
  const rel=p.startsWith(JOURNEY+"/")?p.slice(JOURNEY.length+1):"";
  if(rel==="TrainNumbers/TrainNumberRef")frame.number.push(value);
  else if(rel==="VehicleMode")frame.mode=one(frame.mode,value);
  else if(rel==="RecordedAtTime")frame.recorded=one(frame.recorded,value);
  else if(rel==="Monitored")frame.monitored=one(frame.monitored,value);
  else if(rel==="PredictionInaccurate")frame.inaccurate=one(frame.inaccurate,value);
  else if(rel==="Cancellation")frame.cancelled=one(frame.cancelled,value);
  if(call){
   for(const root of CALLS){
    if(rel===root){if(frame.calls.length>=2048)throw new Error("Trop d'arrêts");frame.calls.push(call);call=null; break;}
    for(const f of fields) if(rel===`${root}/${f}`)call[f]=one(call[f],value);
   }
  }
  if(p!==JOURNEY)return;
  if(frame.mode==="rail" && frame.number.includes(q.number)){
   const current=fresh(frame.recorded,now);
   for(const stop of frame.calls){
    if(stop.StopPointRef!==`FR:ScheduledStopPoint::${q.location}` || stop.Cancellation==="true")continue;
    const scheduled=local(stop.AimedArrivalTime);if(!scheduled||scheduled.slice(0,10)!==q.date)continue;
    const cancellation=current&&frame.cancelled==="true";
    const live=current&&frame.monitored==="true"&&frame.inaccurate==="false"&&stop.PredictionInaccurate!=="true"&&frame.cancelled!=="true";
    const estimated=live?local(stop.ExpectedArrivalTime):null,actual=live?local(stop.ActualArrivalTime):null;
    matches.push({status:"found",provider:PROVIDER,scheduled,estimated,actual,quality:estimated||actual||cancellation?"realtime":"scheduled",transportStatus:cancellation?"cancelled":null});
   }
  }
  frame=null;
 });
 try{
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES)throw new Error("Flux trop volumineux");parser.write(decoder.decode(value,{stream:true}));}
  parser.write(decoder.decode()).close();
  if(!seenDelivery||!fresh(feedTime,now))return {status:"unavailable",provider:PROVIDER};
  return matches.length===1 ? matches[0]! : {status:matches.length?"ambiguous":"not_found",provider:PROVIDER};
 }catch{await reader.cancel().catch(()=>{});return {status:"unavailable",provider:PROVIDER};}
 finally{reader.releaseLock();}
}
export async function lookupSncfOpenData(q:TransportQuery,fetcher:typeof fetch):Promise<TransportResult>{
 try{
  // No query parameters or passenger information; no redirects, no payment or authentication.
  const response=await fetcher(new URL(FEED_URL),{headers:{accept:"application/xml"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  if(response.status===429)return {status:"quota",provider:PROVIDER};
  if(!response.ok)return {status:"unavailable",provider:PROVIDER};
  return await readSiri(response,q,Date.now());
 }catch{return {status:"unavailable",provider:PROVIDER};}
}
