import {NextResponse} from "next/server";
import {requireDriverId} from "@/lib/auth";
import {beginGps,updateGps,stopGps,validGpsFix,validGpsSession} from "@/lib/orders/gps-presence";
export const dynamic="force-dynamic";
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"cache-control":"no-store"}});
export async function POST(req:Request){
  if(!req.headers.get("content-type")?.startsWith("application/json"))return reply({ok:false},415);
  if(req.headers.get("origin")!==new URL(req.url).origin)return reply({ok:false},403);
  let driverId:string;try{driverId=await requireDriverId();}catch{return reply({ok:false},401);}
  const body=await req.json().catch(()=>null) as {action?:unknown;session?:unknown;fix?:unknown}|null;
  try{
    if(body?.action==="begin"){const session=await beginGps(driverId);return session?reply({session}):reply({ok:false},409);}
    if(!validGpsSession(body?.session))return reply({ok:false},400);
    if(body?.action==="stop"){await stopGps(driverId,body.session);return reply({ok:true});}
    if(body?.action!=="fix"||!validGpsFix(body.fix))return reply({ok:false},400);
    return await updateGps(driverId,body.session,body.fix)?reply({ok:true}):reply({ok:false},409);
  }catch{return reply({ok:false},503);}
}
