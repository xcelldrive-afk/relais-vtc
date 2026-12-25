import { Back, Tabs } from "@/components/ui";
import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {listVehicles,parisToday} from "@/lib/drivers/vehicle-inventory";
import {listVehicleCompliance} from "@/lib/drivers/vehicle-review";
import {buildFleetDeadlines,filterFleetDeadlines,parseDeadlineQuery,deadlineViews,deadlineScopes,type FleetDeadline} from "@/lib/drivers/fleet-deadlines";
export const metadata:Metadata={title:"Échéances du parc · Relais VTC",robots:{index:false,follow:false}};
const path="/espace/profil/vehicules/echeances",inventory="/espace/profil/vehicules";
const dateText=(value:string)=>value.split("-").reverse().join("/");
const views=Object.entries(deadlineViews) as [keyof typeof deadlineViews,string][];
const scopes=Object.entries(deadlineScopes) as [keyof typeof deadlineScopes,string][];
function Task({item}:{item:FleetDeadline}){
 const {vehicle:v,source,kind,bucket}=item;
 const href=source==="document"?`${inventory}/${v.id}/pieces`:kind==="maintenance"?`${inventory}/${v.id}/entretien`:`${inventory}#vehicule-${v.id}`;
 return <li className="grid min-w-0 gap-3 rounded-2xl border border-line bg-raised p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-5">
  <div className="grid min-w-0 gap-2">
   <div className="flex flex-wrap gap-2"><span className={`rounded-full px-3 py-1 text-xs font-bold ${bucket==="urgent"?"bg-accent-soft text-ink":bucket==="soon"?"bg-brand-soft text-brand":"bg-sunken text-muted"}`}>{item.status}</span><span className="rounded-full bg-sunken px-3 py-1 text-xs font-semibold">{v.active?"Référencé":"Non actif"}</span></div>
   <h3 className="break-words font-display text-xl font-bold">{item.label}</h3>
   <p className="break-words text-sm font-semibold">{v.make} {v.model}{v.plate?` · ${v.plate}`:""}</p>
   <p className="text-sm text-muted">{source==="declared"?"Date déclarée":kind==="documents"?"Contrôle des pièces non disponible": "Pièce examinée ou à examiner"}{item.date?` · ${dateText(item.date)}`:""}</p>
  </div>
  <Link href={href} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-brand px-4 py-2 text-sm font-bold text-brand">{source==="document"?"Ouvrir les justificatifs":kind==="maintenance"?"Ouvrir l’entretien":"Modifier la date"}</Link>
 </li>;
}
export default async function DeadlinesPage({searchParams}:{searchParams:Promise<{vue?:string;parc?:string}>}){
 await connection();if(!isDriverPilot(process.env))notFound();
 const id=await driverIdOrRedirect(),params=await searchParams,q=parseDeadlineQuery(params.vue,params.parc),today=parisToday();
 const [vehicles,docs]=await Promise.all([listVehicles(id).catch(()=>null),listVehicleCompliance(id,id).catch(()=>null)]);
 const items=vehicles?buildFleetDeadlines(vehicles,docs,today):null;
 const scoped=items===null?null:filterFleetDeadlines(items,{...q,view:"all"});
 const filtered=items===null?null:filterFleetDeadlines(items,q);
 return <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
  <Back href={inventory}>Mes véhicules</Back>
  <header className="grid min-w-0 gap-2">
   <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Échéances du parc</h1>
   <p className="max-w-prose text-muted">Prépare les renouvellements sans ouvrir chaque fiche. Les dates déclarées et l’état des justificatifs sont indépendants : ce suivi ne confirme pas la validité ni la disponibilité d’un véhicule.</p>
  </header>
  {vehicles===null?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Impossible de charger ton inventaire. Réessaie plus tard.</p>:<>
   <p className="text-xs text-muted">Vérification du {dateText(today)} (Paris). Indicateurs par tâche, pas par véhicule. Aucune modification ni notification automatique.</p>
   {docs===null&&<p role="alert" className="rounded-2xl bg-accent-soft p-4">État documentaire indisponible. Les échéances déclarées restent visibles.</p>}
   <Tabs label="Véhicules" items={scopes.map(([s,name])=>({href:`${path}?parc=${s}&vue=${q.view}`,name,active:s===q.scope}))}/>
   <Tabs label="Échéances" items={views.map(([v,name])=>({href:`${path}?parc=${q.scope}&vue=${v}`,name,count:v==="all"?scoped?.length:scoped?.filter(x=>x.bucket===v).length,active:v===q.view}))}/>
   <section className="grid gap-3"><h2 className="font-display text-xl font-bold">{deadlineViews[q.view]} · {filtered?.length} tâche(s)</h2>{filtered?.length?<ul className="grid gap-3">{filtered.map(x=><Task key={`${x.vehicle.id}-${x.kind}`} item={x}/>)}</ul>:<p className="rounded-2xl border border-line bg-raised p-5 text-sm">{vehicles.length?"Aucune échéance à afficher avec ces filtres. Ce n’est pas une validation des véhicules.":"Ajoute d’abord un véhicule à ton inventaire."}</p>}</section>
  </>}
 </main>;
}
