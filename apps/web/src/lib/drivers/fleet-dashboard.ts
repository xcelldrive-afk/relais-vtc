import "server-only";
import { z } from "zod";
import { withUser } from "@/lib/db";

const uuid=z.string().uuid();
const teamSchema=z.object({
  id:uuid,name:z.string(),role:z.enum(["owner","manager","member"]),
  members:z.array(z.object({role:z.enum(["owner","manager","member"])})),
  invites:z.array(z.object({suspended:z.boolean()})),
  management:z.array(z.object({status:z.enum(["pending","active","suspended"])})),
});
const teamsSchema=z.object({verified:z.boolean(),teams:z.array(teamSchema)});
const vehicle=z.object({category:z.enum(["berline","van","premium","electrique"]),seats:z.number().int().min(1).max(8)});
const vehiclesSchema=z.object({id:uuid,can_share:z.boolean(),own:z.array(vehicle.extend({share_id:uuid.nullable()})),shared:z.array(vehicle)});
export type FleetDashboard={
 id:string;name:string;role:"owner"|"manager";members:number;
 invitations:{pending:number;suspended:number};
 delegations:{pending:number;active:number;suspended:number}|null;
 vehicles:{total:number;byCategory:Record<z.infer<typeof vehicle>["category"],number>;upToFour:number;fiveOrMore:number};
};

/** Les projections existantes appliquent déjà les droits SQL de l'internaute.
 * Une seule lecture, un seul instantané. Ne retourne que les agrégats autorisés. */
export async function readFleetDashboard(driver:string,fleet:string):Promise<FleetDashboard|null>{
 const id=uuid.parse(fleet),[rows]=await withUser(driver,sql=>[sql`SELECT app.my_fleets() AS teams, app.fleet_vehicle_directory(${id}::uuid) AS vehicles`]);
 const row=rows[0];if(row?.teams==null||row.vehicles==null)return null;
 const state=teamsSchema.parse(row.teams),team=state.teams.find(t=>t.id===id);
 if(!state.verified||!team||team.role==="member")return null;
 const directory=vehiclesSchema.parse(row.vehicles);
 if(directory.id!==id||!directory.can_share)return null;
 const visible=[...directory.own.filter(v=>v.share_id!==null),...directory.shared];
 const byCategory={berline:0,van:0,premium:0,electrique:0};let upToFour=0;
 for(const v of visible){byCategory[v.category]++;if(v.seats<=4)upToFour++;}
 const suspended=team.invites.filter(i=>i.suspended).length;
 return {id,name:team.name,role:team.role,members:team.members.length,
   invitations:{pending:team.invites.length-suspended,suspended},
   delegations:team.role==="owner"?{
     pending:team.management.filter(m=>m.status==="pending").length,
     active:team.management.filter(m=>m.status==="active").length,
     suspended:team.management.filter(m=>m.status==="suspended").length,
   }:null,
   vehicles:{total:visible.length,byCategory,upToFour,fiveOrMore:visible.length-upToFour}};
}
