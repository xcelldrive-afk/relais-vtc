import {NextResponse} from "next/server";
import {qaDriverAllowed,qaPilotEnvironment} from "@/lib/orders/qa-dispatch";
import {readGpsToken} from "@/lib/gps-token";
import {updateGps,stopGps,validGpsFix} from "@/lib/orders/gps-presence";
export const dynamic="force-dynamic";
const reply=(ok:boolean,status=200)=>NextResponse.json({ok},{status,headers:{"cache-control":"no-store"}});
const claim=(req:Request)=>readGpsToken(req.headers.get("authorization")?.replace(/^Bearer /,"")??"");
export async function POST(req:Request){
 const c=claim(req);if(!c)return reply(false,401);
 if(!qaPilotEnvironment(process.env))return reply(false,503);
 if(!qaDriverAllowed(process.env,c.driverId)){try{await stopGps(c.driverId,c.sessionId);}catch{}return reply(false,409);}
 const f=await req.json().catch(()=>null);if(!validGpsFix(f))return reply(false,400);
 try{return await updateGps(c.driverId,c.sessionId,f)?reply(true):reply(false,409);}catch{return reply(false,503);}
}
export async function DELETE(req:Request){
 const c=claim(req);if(!c)return reply(false,401);
 if(!qaPilotEnvironment(process.env))return reply(false,503);
 try{await stopGps(c.driverId,c.sessionId);return reply(true);}catch{return reply(false,503);}
}
