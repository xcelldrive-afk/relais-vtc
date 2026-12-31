import "server-only";
import {sqlOwner} from "@/lib/db";
import {liveNearDriversOf} from "./gps-presence";
import {qaConfig,qaSlot,qaScenario} from "./qa-dispatch";

type QaScenario=ReturnType<typeof qaScenario>;
/** Même lecture de sélection pour la simulation et son diagnostic, sans écriture ni envoi. */
export async function qaEligibility(ids:readonly string[],s:QaScenario,at:string){
 const allowed=await sqlOwner()`SELECT slug FROM app.drivers WHERE id=ANY(${[...ids]}::uuid[]) AND status='verified' AND xcell_rides` as {slug:string}[];
 const slugs=[...new Set(allowed.map(x=>x.slug))];
 const near=await liveNearDriversOf(s.pickup,slugs,30);
 const free=near.length?await sqlOwner()`SELECT slug FROM app.order_free_drivers(${near.map(x=>x.slug)}::text[],${at}::timestamptz,${s.durationS}::int,${s.pickup.lon}::float8,${s.pickup.lat}::float8,${s.dropoff.lon}::float8,${s.dropoff.lat}::float8,${s.passengers}::int,${s.luggage}::int,'{}'::jsonb)` as {slug:string}[]:[];
 const eligible=near.filter(x=>free.some(f=>f.slug===x.slug));
 return {verified:slugs.length,near,eligible};
}

export type QaGpsStatus={kind:"inactive"}|{kind:"unavailable"}|{kind:"ready";verified:number;nearby:number;compatible:number};
/** Aucun identifiant, distance, position ni token ne sort de ce diagnostic admin. */
export async function readQaGpsStatus(env:Record<string,string|undefined>,now=Date.now()):Promise<QaGpsStatus>{
 const config=qaConfig(env,now);
 if(!config)return {kind:"inactive"};
 try{
  const {verified,near,eligible}=await qaEligibility(config.ids,qaScenario(qaSlot(now)),new Date(now+20*60_000).toISOString());
  return {kind:"ready",verified,nearby:near.length,compatible:eligible.length};
 }catch{return {kind:"unavailable"};}
}
