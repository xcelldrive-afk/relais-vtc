import "server-only";
import {z} from "zod";
import {withUser} from "@/lib/db";
const uuid=z.string().uuid();
const shape=z.object({id:uuid,make:z.string(),model:z.string(),category:z.enum(["berline","van","premium","electrique"]),seats:z.number().int().min(1).max(8),luggage:z.number().int().min(0).max(12).nullable()});
const directory=z.object({id:uuid,name:z.string(),can_share:z.boolean(),consent_context:uuid,own:z.array(shape.extend({plate:z.string().nullable(),share_id:uuid.nullable(),share_version:uuid.nullable()})),shared:z.array(shape.extend({owner:z.string()}))});
const consentSchema=z.object({context:uuid,version:uuid.nullable()});
export type FleetShareConsent=z.infer<typeof consentSchema>;
export type FleetVehicles=z.infer<typeof directory>;
export const isFleetId=(id:unknown)=>uuid.safeParse(id).success;
export async function readFleetVehicles(driver:string,fleet:string):Promise<FleetVehicles|null>{
 const id=uuid.parse(fleet),[rows]=await withUser(driver,sql=>[sql`SELECT app.fleet_vehicle_directory(${id}::uuid) AS state`]);
 return rows[0]?.state==null?null:directory.parse(rows[0].state);
}
export async function changeFleetVehicle(driver:string,fleet:string,target:string,kind:unknown,consent:unknown=null){
 const f=uuid.parse(fleet),id=uuid.parse(target),action=z.enum(["share","revoke"]).parse(kind);
 const c=action==="share"?consentSchema.parse(consent):null;
 const [rows]=await withUser(driver,sql=>c?[sql`SELECT app.share_fleet_vehicle(${f}::uuid,${id}::uuid,${c.context}::uuid,${c.version}::uuid) AS result`]:[sql`SELECT app.revoke_fleet_vehicle(${f}::uuid,${id}::uuid) AS result`]);
 return z.enum(["shared","existing","limit","revoked","unavailable","stale"]).parse(rows[0]?.result);
}
