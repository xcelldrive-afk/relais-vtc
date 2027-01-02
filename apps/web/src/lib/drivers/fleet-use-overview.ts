import "server-only";
import {z} from "zod";
import {withUser} from "@/lib/db";
const views=z.enum(["active","review","pending","agreed","history"]);
export type OverviewView=z.infer<typeof views>;
const count=z.number().int().nonnegative(),uuid=z.string().uuid(),instant=z.string().datetime({offset:true});
const item=z.object({id:uuid,fleet:uuid,team:z.string(),direction:z.enum(["sent","received"]),vehicle:z.string().nullable(),peer:z.string().nullable(),start:instant,end:instant,expires:instant,status:z.enum(["pending","accepted","ended","expired","completed","suspended"]),agenda:z.enum(["clear","conflict"]).nullable(),bucket:z.enum(["review","pending","agreed","history"])}).refine(v=>v.agenda===null||(v.direction==="received"&&v.status==="accepted"),"Contrôle agenda réservé au destinataire d’un accord actif");
const schema=z.object({checked_at:instant,page:z.number().int().min(1).max(9999),matched:count,counts:z.object({active:count,review:count,pending:count,agreed:count,history:count}),items:z.array(item).max(20)});
export type FleetUseOverview=z.infer<typeof schema>;
export function parseOverviewQuery(view:unknown,page:unknown):{view:OverviewView;page:number}{
 const v=views.safeParse(view),p=typeof page==="string"&&/^[1-9]\d{0,3}$/.test(page)?Number(page):1;
 return {view:v.success?v.data:"active",page:p};
}
export async function readFleetUseOverview(driver:string,view:unknown,page:unknown):Promise<FleetUseOverview|null>{
 const v=views.parse(view),p=z.number().int().min(1).max(9999).parse(page);
 const [rows]=await withUser(driver,sql=>[sql`SELECT app.my_fleet_use_overview(${v},${p}::int) AS state`]);
 return rows[0]?.state==null?null:schema.parse(rows[0].state);
}
