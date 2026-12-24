import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {passengerBookings,passengerBookingPage} from "@/lib/passenger-bookings";
import {isDriverPilot} from "@/lib/pilot-config";
import {buildTripSummaryPdf} from "@/lib/passenger-trip-summary";

export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"cache-control":"private, no-store","referrer-policy":"no-referrer","x-content-type-options":"nosniff","x-robots-tag":"noindex, nofollow"};
function unavailable(status:number,message:string){
  return new Response(message,{status,headers:{...headers,"content-type":"text/plain; charset=utf-8"}});
}

export async function GET(request:Request){
  if(!isDriverPilot(process.env))return unavailable(404,"Récapitulatif indisponible.");
  try {
    const identity=passengerIdentity(await getCurrentUser());
    if(!identity)return unavailable(401,"Connectez-vous à votre compte vérifié.");
    const params=new URL(request.url).searchParams;
    const refs=params.getAll("reference"),pages=params.getAll("page");
    const reference=refs[0];
    if(refs.length!==1||!reference||!/^RV-\d{4}-\d{6}$/.test(reference)||
      pages.length>1||(pages.length===1&&!/^[1-9][0-9]{0,3}$/.test(pages[0]!)))
      return unavailable(404,"Récapitulatif indisponible.");
    // La fonction SQL ne retourne que les dossiers rattachés au compte de session,
    // y compris après changement de référent. Ne pas utiliser un token de suivi.
    const {items}=await passengerBookings(identity.id,"past",passengerBookingPage(pages[0]));
    const trip=items.find(item=>item.reference===reference&&item.status==="completed"&&!item.replacementReference);
    if(!trip||!Number.isFinite(trip.pickupAt.getTime())||!trip.pickup?.trim()||!trip.dropoff?.trim()||!trip.company?.trim())
      return unavailable(404,"Récapitulatif indisponible. Revenez à votre historique.");
    const bytes=await buildTripSummaryPdf({reference:trip.reference,pickupAt:trip.pickupAt,pickup:trip.pickup,dropoff:trip.dropoff,company:trip.company});
    return new Response(Buffer.from(bytes),{headers:{...headers,"content-type":"application/pdf","content-disposition":`attachment; filename="trajet-${reference}.pdf"`}});
  }catch{
    return unavailable(503,"Récapitulatif momentanément indisponible. Réessayez plus tard depuis votre historique.");
  }
}
