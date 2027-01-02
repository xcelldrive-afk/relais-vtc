import { requireDriverId, NotSignedInError, NoDriverProfileError } from "@/lib/auth";
import { hasFullApp } from "@/lib/pilot-config";
import { buildPlatformRevenueCsv, parsePlatformRevenueMonth, readPlatformRevenue } from "@/lib/platform-revenue";

export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"cache-control":"private, no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","x-robots-tag":"noindex, nofollow"};
function message(status:number,text:string){return new Response(text,{status,headers:{...headers,"content-type":"text/plain; charset=utf-8"}});}
export async function GET(request:Request){
 if(!hasFullApp(process.env))return message(404,"Export indisponible.");
 let driverId:string;
 try{driverId=await requireDriverId();}catch(e){if(e instanceof NotSignedInError||e instanceof NoDriverProfileError)return message(401,"Connecte-toi à ton espace chauffeur.");return message(503,"Session momentanément indisponible.");}
 const now=new Date(),values=new URL(request.url).searchParams.getAll("mois");
 const month=parsePlatformRevenueMonth(values.length>1?values:values[0],now);
 if(!month)return message(400,"Mois invalide.");
 try{
  const report=await readPlatformRevenue(driverId,month,now);
  const csv=buildPlatformRevenueCsv(report);
  return new Response(csv,{headers:{...headers,"content-type":"text/csv; charset=utf-8","content-disposition":`attachment; filename="relais-vtc-plateformes-${month}.csv"`}});
 }catch{return message(503,"Export momentanément indisponible. Réessaie plus tard.");}
}
