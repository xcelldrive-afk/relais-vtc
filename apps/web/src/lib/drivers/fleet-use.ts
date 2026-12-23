import "server-only";
import {z} from "zod";
import {withUser} from "@/lib/db";
import {parseDeclaredWindow} from "@/lib/dispatch/declared-windows";
const uuid=z.string().uuid(),instant=z.string().datetime({offset:true});
const proposal=z.object({id:uuid,direction:z.enum(["sent","received"]),vehicle:z.string().nullable(),peer:z.string().nullable(),start:instant,end:instant,expires:instant,status:z.enum(["pending","accepted","ended","expired","completed","suspended"])});
const schema=z.object({id:uuid,name:z.string(),can_propose:z.boolean(),own:z.array(z.object({id:uuid,name:z.string(),plate:z.string().nullable()})),recipients:z.array(z.object({context:uuid,name:z.string()})),proposals:z.array(proposal),limited:z.boolean()});
export type FleetUseState=z.infer<typeof schema>;
export function parseFleetUseWindow(start:string,end:string,now=new Date()){
 const w=parseDeclaredWindow(start,end,now);return w&&Date.parse(w.startsAt)>+now?w:null;
}
export async function readFleetUse(driver:string,fleet:string):Promise<FleetUseState|null>{
 const f=uuid.parse(fleet),[rows]=await withUser(driver,sql=>[sql`SELECT app.fleet_use_directory(${f}::uuid) AS state`]);
 return rows[0]?.state==null?null:schema.parse(rows[0].state);
}
const input=z.object({share:uuid,target:uuid,request:uuid,start:z.string(),end:z.string()});
const result=z.enum(["proposed","existing","stale","invalid","unavailable","conflict","limit","agenda","accepted","ended"]);
export async function proposeFleetUse(driver:string,fleet:string,data:unknown,now=new Date()){
 const f=uuid.parse(fleet),v=input.parse(data),w=parseFleetUseWindow(v.start,v.end,now);
 if(!w)throw Error("Créneau invalide.");
 const [rows]=await withUser(driver,sql=>[sql`SELECT app.propose_fleet_vehicle_use(${f}::uuid,${v.share}::uuid,${v.target}::uuid,${v.request}::uuid,${w.startsAt}::timestamptz,${w.endsAt}::timestamptz) AS result`]);
 return result.parse(rows[0]?.result);
}
export async function respondFleetUse(driver:string,fleet:string,proposalId:string,kind:unknown){
 const f=uuid.parse(fleet),id=uuid.parse(proposalId),action=z.enum(["accept","end"]).parse(kind);
 const [rows]=await withUser(driver,sql=>action==="accept"?[sql`SELECT app.accept_fleet_vehicle_use(${f}::uuid,${id}::uuid) AS result`]:[sql`SELECT app.end_fleet_vehicle_use(${f}::uuid,${id}::uuid) AS result`]);
 return result.parse(rows[0]?.result);
}
