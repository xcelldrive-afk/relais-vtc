"use server";

import { requireDriverId } from "@/lib/auth";
import { createLimiter } from "@/lib/rate-limit";
import { lookupTransportArrival, parseTransportQuery } from "@/lib/transport-arrival";
import { isDriverPilot, liveTrainTimesEnabled } from "@/lib/pilot-config";
import type { TransportLookupReceipt } from "@/lib/transport-types";

const perDriver = createLimiter({max:4,windowMs:600_000});
const common = createLimiter({max:20,windowMs:600_000,maxKeys:1});
const cache = new Map<string,{result:TransportLookupReceipt;expires:number}>();

/** One deliberate lookup, authenticated driver only; no polling or booking mutation. */
export async function transportLookupAction(input:unknown):Promise<TransportLookupReceipt>{
 const q=parseTransportQuery(input),provider=q?.kind==="train"?"sncf":process.env.RELAIS_PILOT_FLIGHTBYTE_KEY?.trim()?"flightbyte":"airlabs";
 if(!q)return {status:"invalid",provider};
 if(!(isDriverPilot(process.env)&&process.env.VERCEL_ENV==="preview")&&!(q.kind==="train"&&liveTrainTimesEnabled(process.env)))return {status:"disabled",provider};
 let driver:string;
 try{driver=await requireDriverId();}catch{return {status:"disabled",provider};}
 if(!perDriver(driver))return {status:"quota",provider};
 const key=JSON.stringify(q),now=Date.now(),existing=cache.get(key);
 if(existing&&existing.expires>now)return existing.result;
 if(!common("all"))return {status:"quota",provider};
 const result=await lookupTransportArrival(q,process.env);
 if(result.status==="found"||result.status==="not_found"){
  const receipt={...result,checkedAt:new Date(Date.now()).toISOString()};
  cache.set(key,{result:receipt,expires:now+120_000});
  while(cache.size>200)cache.delete(cache.keys().next().value!);
  return receipt;
 }
 return result;
}
