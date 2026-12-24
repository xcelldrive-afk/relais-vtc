import {formatParis} from "@relais/shared";
import {driverChangeContext} from "@/lib/passenger-change-requests";
import {ChangeRequestReadForm} from "./change-request-read-form";
export async function DriverChangeRequestPanel({driver,booking}:{driver:string;booking:string}){
 const request=await driverChangeContext(driver,booking).catch(()=>undefined);
 if(request===undefined)return <p role="status" className="rounded-2xl bg-accent-soft p-4 text-sm">Demandes de changement momentanément indisponibles.</p>;
 if(!request)return null;
 return <section aria-label="Demande de changement du passager" className="grid min-w-0 gap-3 rounded-2xl border border-line bg-raised p-5">
  <p className="text-xs font-bold uppercase text-brand">{request.read_at?"Demande lue":"À traiter · Demande du passager"}</p>
  <h2 className="font-display text-xl font-bold">{request.kind==="cancel"?"Demande d’annulation":"Demande de modification"}</h2>
  <p className="text-sm text-muted">{formatParis(new Date(request.created_at))}</p>
  <p className="whitespace-pre-wrap break-words rounded-xl bg-sunken p-3 text-sm">{request.note}</p>
  <p className="text-sm">Vérifie les conditions et contacte le passager avant de modifier ou d’annuler le dossier. Marquer comme lu ne signifie pas accepter.</p>
  {!request.read_at&&<ChangeRequestReadForm booking={booking} request={request.id}/>}
 </section>;
}
