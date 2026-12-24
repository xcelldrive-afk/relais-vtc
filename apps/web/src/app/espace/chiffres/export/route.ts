import {requireDriverId,NotSignedInError,NoDriverProfileError} from "@/lib/auth";
import {isDriverPilot} from "@/lib/pilot-config";
import {getPilotRevenueReport,buildPilotRevenueCsv} from "@/lib/pilot-revenue";

export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"cache-control":"private, no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","x-robots-tag":"noindex, nofollow"};
function message(status:number,text:string){return new Response(text,{status,headers:{...headers,"content-type":"text/plain; charset=utf-8"}});}
export async function GET(){
 if(!isDriverPilot(process.env))return message(404,"Export indisponible.");
 let driverId:string;
 try{driverId=await requireDriverId();}catch(e){if(e instanceof NotSignedInError||e instanceof NoDriverProfileError)return message(401,"Connecte-toi à ton espace chauffeur.");return message(503,"Session momentanément indisponible.");}
 try{
  // Aucun identifiant ou mois provenant de la demande : uniquement la session et les 12 mois du rapport.
  const report=await getPilotRevenueReport(driverId);
  const csv=buildPilotRevenueCsv(report);
  return new Response(csv,{headers:{...headers,"content-type":"text/csv; charset=utf-8","content-disposition":`attachment; filename="relais-vtc-revenus-test-${report.at(-1)!.month}.csv"`}});
 }catch{return message(503,"Export de test momentanément indisponible. Réessaie plus tard.");}
}
