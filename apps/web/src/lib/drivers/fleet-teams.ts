import "server-only";
import {z} from "zod";
import {withUser} from "@/lib/db";
const uuid=z.string().uuid();
const name=z.string().min(1).max(200);
const invite=z.object({id:uuid,name,expires:z.string().datetime({offset:true}),suspended:z.boolean().default(false)});
const member=z.object({id:uuid.nullable(),name,role:z.enum(["owner","manager","member"]),me:z.boolean()});
const management=z.object({id:uuid,member:uuid,name,me:z.boolean(),status:z.enum(["pending","active","suspended"]),expires:z.string().datetime({offset:true})});
const schema=z.object({verified:z.boolean(),reference:uuid.nullable(),teams:z.array(z.object({id:uuid,name,role:z.enum(["owner","manager","member"]),members:z.array(member),invites:z.array(invite),management:z.array(management).default([])})),invitations:z.array(invite.extend({owner:name}))});
export type FleetState=z.infer<typeof schema>;
const command=z.discriminatedUnion("kind",[
 z.object({kind:z.literal("reference")}),z.object({kind:z.literal("create"),name:z.string().trim().min(1).max(80)}),
 z.object({kind:z.literal("invite"),fleet:uuid,reference:uuid}),
 z.object({kind:z.literal("accept"),invite:uuid}),z.object({kind:z.literal("revoke"),invite:uuid}),
 z.object({kind:z.literal("remove"),fleet:uuid,member:uuid}),
 z.object({kind:z.literal("proposeManager"),fleet:uuid,member:uuid}),
 z.object({kind:z.literal("acceptManager"),grant:uuid}),z.object({kind:z.literal("endManager"),grant:uuid})
]);
export async function readFleets(driver:string):Promise<FleetState|null>{
 const [rows]=await withUser(driver,sql=>[sql`SELECT app.my_fleets() AS state`]);
 return rows[0]?.state==null?null:schema.parse(rows[0].state);
}
export async function mutateFleet(driver:string,input:unknown){
 const c=command.parse(input);
 const [rows]=await withUser(driver,sql=>{
 switch(c.kind){
 case "reference":return [sql`SELECT app.fleet_reference() AS result`];
 case "create":return [sql`SELECT app.create_fleet(${c.name}) AS result`];
 case "invite":return [sql`SELECT app.invite_fleet_member(${c.fleet}::uuid,${c.reference}::uuid) AS result`];
 case "accept":return [sql`SELECT app.accept_fleet_invite(${c.invite}::uuid) AS result`];
 case "revoke":return [sql`SELECT app.revoke_fleet_invite(${c.invite}::uuid) AS result`];
 case "remove":return [sql`SELECT app.remove_fleet_member(${c.fleet}::uuid,${c.member}::uuid) AS result`];
 case "proposeManager":return [sql`SELECT app.propose_fleet_management(${c.fleet}::uuid,${c.member}::uuid) AS result`];
 case "acceptManager":return [sql`SELECT app.accept_fleet_management(${c.grant}::uuid) AS result`];
 case "endManager":return [sql`SELECT app.end_fleet_management(${c.grant}::uuid) AS result`];
 }});
 const result=rows[0]?.result;
 if(c.kind==="reference")return result===null?"unavailable":(uuid.parse(result),"reference");
 return z.enum(["created","existing","conflict","invalid","unavailable","invited","limit","accepted","revoked","removed","proposed","delegated","ended"]).parse(result);
}
