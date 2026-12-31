import {timingSafeEqual} from "node:crypto";
import {NextResponse} from "next/server";
import {qaConfig} from "@/lib/orders/qa-dispatch";
import {runGpsExercise} from "@/lib/orders/qa-dispatch-server";
export const dynamic="force-dynamic";
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"cache-control":"no-store"}});
export async function POST(req:Request){
 const now=Date.now(),config=qaConfig(process.env,now);
 if(!config)return reply({ok:false,reason:"inactive"},503);
 const supplied=Buffer.from(req.headers.get("authorization")??"");
 const expected=Buffer.from("Bearer "+config.secret);
 if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))return reply({ok:false},401);
 try{return reply({ok:true,...await runGpsExercise(config,now)});}catch{return reply({ok:false},503);}
}
