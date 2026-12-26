import "server-only";
import {withUser} from "@/lib/db";
import {parisToday} from "./vehicle-inventory";
import {maintenanceKinds,type MaintenanceKind} from "./vehicle-maintenance-kinds";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail=()=>new Error("Informations d’entretien invalides");
const clean=(v:unknown)=>typeof v==="string"?v.trim():"";
function day(v:unknown){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<"2000-01-01"||v>"2100-12-31")throw fail();const d=new Date(v+"T00:00:00Z");if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)throw fail();return v;}
export function parseMaintenance(input:Record<string,unknown>,now=new Date()){
 const request=clean(input.request),kind=clean(input.kind),date=day(input.date),rawKm=clean(input.km),rawCost=clean(input.cost),note=clean(input.note);
 if(!uuid.test(request)||!Object.hasOwn(maintenanceKinds,kind)||date>parisToday(now)||note.length>300||!(rawKm===""||/^(0|[1-9]\d{0,6})$/.test(rawKm))||!(rawCost===""||/^\d{1,6}(?:[.,]\d{1,2})?$/.test(rawCost)))throw fail();
 const km=rawKm===""?null:Number(rawKm);const parts=rawCost.replace(",",".").split(".");const cents=rawCost===""?null:Number(parts[0])*100+Number((parts[1]??"").padEnd(2,"0"));
 if((km!==null&&km>3000000)||(cents!==null&&cents>10000000))throw fail();return {request,kind:kind as MaintenanceKind,date,km,cents,note:note||null};
}
export function parseMaintenancePage(v:unknown){return typeof v==="string"&&/^[1-9][0-9]{0,3}$/.test(v)?Number(v):1;}
export async function addMaintenance(driver:string,vehicle:string,input:Record<string,unknown>,now=new Date()):Promise<"created"|"existing"|"conflict"|"unavailable">{
 if(!uuid.test(vehicle))throw fail();const e=parseMaintenance(input,now);const [rows]=await withUser(driver,sql=>[sql`SELECT app.add_vehicle_maintenance(${vehicle}::uuid,${e.request}::uuid,${e.kind},${e.date}::date,${e.km}::int,${e.cents}::int,${e.note}) AS result`]);
 const r=rows[0]?.result;if(r!=="created"&&r!=="existing"&&r!=="conflict"&&r!=="unavailable")throw fail();return r;
}
export async function cancelMaintenance(driver:string,vehicle:string,event:string,reason:string):Promise<"cancelled"|"existing"|"invalid"|"unavailable">{
 const note=clean(reason);if(!uuid.test(vehicle)||!uuid.test(event)||!note||note.length>300)return "invalid";
 const [rows]=await withUser(driver,sql=>[sql`SELECT app.cancel_vehicle_maintenance(${vehicle}::uuid,${event}::uuid,${note}) AS result`]);const r=rows[0]?.result;if(r!=="cancelled"&&r!=="existing"&&r!=="invalid"&&r!=="unavailable")throw fail();return r;
}
export type MaintenanceEvent={id:string;kind:MaintenanceKind;date:string;km:number|null;cents:number|null;note:string|null;cancelNote:string|null};
export type MaintenanceLog={count:number;costCount:number;totalCents:number;lastKm:number|null;lastKmDate:string|null;matched:number;items:MaintenanceEvent[]};
const int=(n:unknown):number=>{if(typeof n!=="number"||!Number.isSafeInteger(n)||n<0)throw fail();return n;};
const optInt=(n:unknown)=>n===null?null:int(n);
const optText=(v:unknown)=>{if(v===null)return null;if(typeof v!=="string"||v.length>300)throw fail();return v;};
export async function maintenanceLog(driver:string,vehicle:string,page:number):Promise<MaintenanceLog|null>{
 if(!uuid.test(vehicle))throw fail();const [rows]=await withUser(driver,sql=>[sql`SELECT app.vehicle_maintenance_log(${vehicle}::uuid,${parseMaintenancePage(String(page))}::int) AS data`]);const r=rows[0]?.data;if(r===null)return null;
 if(!r||!Array.isArray(r.items))throw fail();const count=int(r.count),costCount=int(r.cost_count),totalCents=int(r.total_cents),matched=int(r.matched),lastKm=optInt(r.last_km),lastKmDate=r.last_km_date===null?null:day(r.last_km_date);
 if(costCount>count||count>matched||(!costCount&&totalCents!==0)||(lastKm===null)!==(lastKmDate===null)||r.items.length>20)throw fail();
 return {count,costCount,totalCents,lastKm,lastKmDate,matched,items:r.items.map((e:Record<string,unknown>)=>{if(typeof e.id!=="string"||!uuid.test(e.id)||typeof e.kind!=="string"||!Object.hasOwn(maintenanceKinds,e.kind))throw fail();return {id:e.id,kind:e.kind as MaintenanceKind,date:day(e.date),km:optInt(e.km),cents:optInt(e.cents),note:optText(e.note),cancelNote:optText(e.cancel_note)};})};
}
