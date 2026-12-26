import "server-only";
import {withUser} from "@/lib/db";
export const vehicleCategories={berline:"Berline",van:"Van",premium:"Premium",electrique:"Électrique"} as const;
export type VehicleCategory=keyof typeof vehicleCategories;
export const dateLabels={insurance:"Assurance · fin de validité",inspection:"Contrôle technique · échéance",maintenance:"Prochain entretien"} as const;
export type VehicleDates=Record<keyof typeof dateLabels,string|null>;
export type InventoryVehicle=VehicleDates&{id:string;make:string;model:string;plate:string|null;category:VehicleCategory;seats:number;luggage:number|null;active:boolean;revision:number};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clean=(v:unknown)=>typeof v==="string"?v.trim():"";
const err=()=>new Error("Informations du véhicule invalides.");
export function parseVehicle(input:Record<string,unknown>){
 const make=clean(input.make),model=clean(input.model),plate=clean(input.plate).toUpperCase().replace(/[\s-]+/g,"-"),category=clean(input.category),seats=clean(input.seats),luggage=clean(input.luggage);
 if(make.length<1||make.length>60||model.length<1||model.length>60||plate.length<4||plate.length>15||!(/^[A-Z0-9]+(-[A-Z0-9]+)*$/).test(plate)||plate.replace(/-/g,"").length<4||plate.replace(/-/g,"").length>12||!Object.hasOwn(vehicleCategories,category)||!(/^[1-8]$/).test(seats)||!(luggage===""||/^(?:[0-9]|1[0-2])$/.test(luggage)))throw err();
 return {make,model,plate,category:category as VehicleCategory,seats:Number(seats),luggage:luggage===""?null:Number(luggage)};
}
function date(v:unknown):string|null{
 if(v===null||v==="")return null;
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<"2000-01-01"||v>"2100-12-31")throw err();
 const d=new Date(v+"T00:00:00Z");if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)throw err();return v;
}
export function parseVehicleDates(input:Record<string,unknown>):VehicleDates{return {insurance:date(input.insurance),inspection:date(input.inspection),maintenance:date(input.maintenance)};}
export function parisToday(now=new Date()){
 const parts=new Intl.DateTimeFormat("fr-FR",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const val=(t:string)=>parts.find(x=>x.type===t)?.value;return `${val("year")}-${val("month")}-${val("day")}`;
}
export function dueState(value:string|null,today:string):"unknown"|"overdue"|"soon"|"later"{
 if(value===null)return "unknown";const days=(Date.parse(value+"T00:00:00Z")-Date.parse(today+"T00:00:00Z"))/86400000;
 return days<0?"overdue":days<=30?"soon":"later";
}
export async function listVehicles(driver:string):Promise<InventoryVehicle[]>{
 const [rows]=await withUser(driver,sql=>[sql`SELECT * FROM app.my_vehicle_inventory()`]);
 return rows.map(r=>{
  if(!uuid.test(r.id)||!Object.hasOwn(vehicleCategories,r.category)||typeof r.make!=="string"||typeof r.model!=="string"||!(r.plate===null||typeof r.plate==="string")||!Number.isInteger(r.seats)||r.seats<1||r.seats>8||!(r.luggage_capacity===null||(Number.isInteger(r.luggage_capacity)&&r.luggage_capacity>=0&&r.luggage_capacity<=12))||typeof r.is_active!=="boolean"||!Number.isSafeInteger(r.revision)||r.revision<0)throw err();
  return {id:r.id,make:r.make,model:r.model,plate:r.plate,category:r.category,seats:r.seats,luggage:r.luggage_capacity,active:r.is_active,revision:r.revision,...parseVehicleDates({insurance:r.insurance_until,inspection:r.inspection_due,maintenance:r.maintenance_due})};
 });
}
export async function addVehicle(driver:string,input:Record<string,unknown>):Promise<"created"|"existing"|"duplicate">{
 const v=parseVehicle(input);const [rows]=await withUser(driver,sql=>[sql`SELECT app.add_inventory_vehicle(${v.make},${v.model},${v.plate},${v.category},${v.seats}::int,${v.luggage}::int) AS result`]);
 const r=rows[0]?.result;if(r!=="created"&&r!=="existing"&&r!=="duplicate")throw err();return r;
}
export async function saveVehicleDates(driver:string,vehicle:string,revision:string,input:Record<string,unknown>):Promise<"saved"|"stale"|"unavailable">{
 if(!uuid.test(vehicle)||!(/^(0|[1-9]\d{0,9})$/).test(revision)||Number(revision)>=2147483647)throw err();
 const d=parseVehicleDates(input);const [rows]=await withUser(driver,sql=>[sql`SELECT app.save_vehicle_dates(${vehicle}::uuid,${Number(revision)}::int,${d.insurance}::date,${d.inspection}::date,${d.maintenance}::date) AS result`]);
 const r=rows[0]?.result;if(r!=="saved"&&r!=="stale"&&r!=="unavailable")throw err();return r;
}

export type RideVehicle={result:"done"|"same"|"busy"|"plate"|"unavailable";tooSmall:number};
/** Un seul véhicule des courses : celui que voient les clients. `tooSmall` : courses à venir avec plus de passagers que de places. */
export async function setRideVehicle(driver:string,vehicle:string):Promise<RideVehicle>{
 if(!uuid.test(vehicle))return {result:"unavailable",tooSmall:0};
 const [rows]=await withUser(driver,sql=>[sql`SELECT result, too_small FROM app.set_ride_vehicle(${vehicle}::uuid)`]);
 const r=rows[0];if(!r)throw err();return {result:r.result,tooSmall:Number(r.too_small)};
}
/** Retrouve la fiche qui vient d'être ajoutée par son immatriculation. */
export async function vehicleByPlate(driver:string,plate:string):Promise<string|null>{
 const [rows]=await withUser(driver,sql=>[sql`SELECT id FROM app.vehicles WHERE driver_id=${driver} AND plate=${plate} ORDER BY created_at DESC LIMIT 1`]);
 return rows[0]?.id??null;
}
/** Catégorie, places et bagages : ce qui décide des courses proposées. La marque et la plaque changent l'identité, donc pas ici. */
export async function saveVehicleSize(driver:string,vehicle:string,input:{category:string;seats:string;luggage:string}):Promise<boolean>{
 if(!uuid.test(vehicle)||!Object.hasOwn(vehicleCategories,input.category)||!(/^[1-8]$/).test(input.seats)||!(input.luggage===""||/^(?:[0-9]|1[0-2])$/.test(input.luggage)))throw err();
 const [rows]=await withUser(driver,sql=>[sql`UPDATE app.vehicles SET category=${input.category}::app.vehicle_cat,seats=${Number(input.seats)}::smallint,luggage_capacity=${input.luggage===""?null:Number(input.luggage)}::smallint WHERE id=${vehicle}::uuid AND driver_id=${driver} RETURNING id`]);
 return rows.length===1;
}
