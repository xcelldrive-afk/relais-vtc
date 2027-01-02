import "server-only";
import {sqlOwner,withUser} from "@/lib/db";
import {validPoint} from "@/lib/address-search";
import {rankLive,LIVE_FIX_MAX_ACCURACY_M,LIVE_FIX_MAX_AGE_MS,type Near,type Point} from "./near";
const UUID=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const validGpsSession=(s:unknown):s is string=>typeof s==="string"&&UUID.test(s);
type Fix=Point&{accuracy:number;recordedAt:number};
export function validGpsFix(f:unknown,now=Date.now()):f is Fix {
  if(!validPoint(f))return false;
  const x=f as Fix;
  return Number.isFinite(x.accuracy)&&x.accuracy>=0&&x.accuracy<=LIVE_FIX_MAX_ACCURACY_M&&Number.isSafeInteger(x.recordedAt)&&x.recordedAt<=now&&x.recordedAt>=now-LIVE_FIX_MAX_AGE_MS;
}
export async function beginGps(driverId:string):Promise<string|null>{
  const [rows]=await withUser(driverId,sql=>[sql`SELECT app.driver_gps_begin() AS session_id`]);
  const s=(rows as {session_id:string|null}[])[0]?.session_id;return validGpsSession(s)?s:null;
}
export async function updateGps(driverId:string,session:string,fix:Fix):Promise<boolean>{
  if(!validGpsSession(session)||!validGpsFix(fix))return false;
  const [rows]=await withUser(driverId,sql=>[sql`SELECT app.driver_gps_set(${session}::uuid,${fix.lat}::float8,${fix.lon}::float8,${fix.accuracy}::float8,${new Date(fix.recordedAt).toISOString()}::timestamptz) AS ok`]);
  return (rows as {ok:boolean}[])[0]?.ok===true;
}
export async function stopGps(driverId:string,session:string):Promise<void>{
  if(validGpsSession(session))await withUser(driverId,sql=>[sql`SELECT app.driver_gps_stop(${session}::uuid)`]);
}
/** Les positions exactes ne sortent jamais vers le client ; le répartiteur ne reçoit que les slugs et distances. */
export async function liveNearDriversOf(pickup:Point,allowedSlugs:readonly string[],radiusKm:number):Promise<Near[]>{
  if(!allowedSlugs.length)return [];
  const rows=await sqlOwner()`SELECT * FROM app.driver_gps_candidates(${[...allowedSlugs]}::text[])` as {slug:string;lat:number;lon:number;accuracy:number;captured_at:string|Date}[];
  return rankLive(pickup,rows.map(r=>({slug:r.slug,lat:Number(r.lat),lon:Number(r.lon),accuracy:Number(r.accuracy),recordedAt:new Date(r.captured_at).getTime(),available:true})),radiusKm).slice(0,60);
}
