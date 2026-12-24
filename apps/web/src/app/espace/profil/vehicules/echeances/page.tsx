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
  <Link href={inventory} className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">← Mes véhicules</Link>
  <header className="relais-reveal grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8">
   <p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Mon parc · Centre de suivi</p>
   <h1 className="font-display text-3xl font-bold sm:text-4xl">Échéances du parc</h1>
   <p className="text-sm leading-relaxed opacity-90">Prépare les renouvellements sans ouvrir chaque fiche. Les dates déclarées et l’état des justificatifs sont indépendants : ce suivi ne confirme pas la validité ni la disponibilité d’un véhicule.</p>
   {scoped&&<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{views.slice(1).map(([v,label])=><div key={v} className="rounded-xl bg-white/10 p-3"><strong className="block font-display text-2xl tabular-nums">{scoped.filter(x=>x.bucket===v).length}</strong><span className="text-xs font-semibold">{label}</span></div>)}</div>}
  </header>
  {vehicles===null?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Impossible de charger ton inventaire. Réessaie plus tard.</p>:<>
   <p className="text-xs text-muted">Vérification du {dateText(today)} (Paris). Indicateurs par tâche, pas par véhicule. Aucune modification ni notification automatique.</p>
   {docs===null&&<p role="alert" className="rounded-2xl bg-accent-soft p-4">État documentaire indisponible. Les échéances déclarées restent visibles.</p>}
   <nav aria-label="Véhicules" className="grid grid-cols-1 gap-2 sm:grid-cols-3">{scopes.map(([s,label])=><Link key={s} href={`${path}?parc=${s}&vue=${q.view}`} aria-current={s===q.scope?"page":undefined} className={`flex min-h-12 items-center justify-center rounded-xl border p-3 text-sm font-semibold ${s===q.scope?"border-brand bg-brand text-brand-ink":"border-line bg-raised"}`}>{label}</Link>)}</nav>
   <nav aria-label="Échéances" className="grid grid-cols-2 gap-2 sm:grid-cols-5">{views.map(([v,label])=><Link key={v} href={`${path}?parc=${q.scope}&vue=${v}`} aria-current={v===q.view?"page":undefined} className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border p-3 text-sm font-semibold ${v===q.view?"border-brand bg-brand text-brand-ink":"border-line bg-raised"}`}><span>{label}</span><strong className="tabular-nums">{v==="all"?scoped?.length:scoped?.filter(x=>x.bucket===v).length}</strong></Link>)}</nav>
   <section className="grid gap-3"><h2 className="font-display text-xl font-bold">{deadlineViews[q.view]} · {filtered?.length} tâche(s)</h2>{filtered?.length?<ul className="grid gap-3">{filtered.map(x=><Task key={`${x.vehicle.id}-${x.kind}`} item={x}/>)}</ul>:<p className="rounded-2xl border border-line bg-raised p-5 text-sm">{vehicles.length?"Aucune échéance à afficher avec ces filtres. Ce n’est pas une validation des véhicules.":"Ajoute d’abord un véhicule à ton inventaire."}</p>}</section>
  </>}
 </main>;
}
