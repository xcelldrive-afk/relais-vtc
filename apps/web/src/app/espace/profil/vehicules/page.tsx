import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {dateLabels,dueState,listVehicles,parisToday,vehicleCategories,type VehicleDates,type InventoryVehicle} from "@/lib/drivers/vehicle-inventory";
import {AddVehicleForm,VehicleDatesForm} from "./vehicle-forms";
export const metadata:Metadata={title:"Mes véhicules · Relais VTC",robots:{index:false,follow:false}};
const fields=Object.entries(dateLabels) as [keyof VehicleDates,string][];
const badge={unknown:"Non renseignée",overdue:"Échue",soon:"Dans les 30 jours",later:"Date renseignée"} as const;
function dateText(date:string|null){return date?date.split("-").reverse().join("/"):"—";}
function VehicleCard({v,today}:{v:InventoryVehicle;today:string}){
 return <article id={`vehicule-${v.id}`} className="grid min-w-0 gap-4 rounded-3xl border border-line bg-raised p-4 sm:p-6">
  <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-brand">{vehicleCategories[v.category]}</p><h2 className="break-words font-display text-2xl font-bold">{v.make} {v.model}</h2><p className="mt-1 text-sm text-muted">{v.plate??"Immatriculation non renseignée"}</p></div><span className={`rounded-full px-3 py-2 text-xs font-bold ${v.active?"bg-brand-soft text-brand":"bg-sunken text-muted"}`}>{v.active?"Référencé pour les courses":"Non actif"}</span></div>
  <div className="flex flex-wrap gap-2 text-sm"><span className="rounded-xl bg-sunken px-3 py-2">{v.seats} places passager</span><span className="rounded-xl bg-sunken px-3 py-2">{v.luggage===null?"Bagages à renseigner":`${v.luggage} valises standard`}</span></div>
  <div className="grid gap-2 sm:grid-cols-3">{fields.map(([key,label])=>{const state=dueState(v[key],today);return <div key={key} className="min-w-0 rounded-xl border border-line p-3"><p className="text-xs text-muted">{label}</p><p className="mt-1 font-display text-lg font-bold tabular-nums">{dateText(v[key])}</p><span className={`inline-flex rounded-full px-2 py-1 text-xs font-bold ${state==="overdue"||state==="soon"?"bg-accent-soft text-ink":"bg-sunken text-muted"}`}>{badge[state]}</span></div>;})}</div>
  <Link href={`/espace/profil/vehicules/${v.id}/entretien`} className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">Carnet d’entretien</Link>
  <Link href={`/espace/profil/vehicules/${v.id}/pieces`} className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">Justificatifs du véhicule</Link>
  <details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">Modifier les échéances</summary><VehicleDatesForm key={`${v.id}-${v.revision}`} vehicle={v} fields={fields}/></details>
 </article>;
}
export default async function VehiclesPage(){
 await connection();if(!isDriverPilot(process.env))notFound();const id=await driverIdOrRedirect();
 const list=await listVehicles(id).catch(()=>null),today=parisToday();
 const concerns=list?.flatMap(v=>fields.map(([k])=>dueState(v[k],today)))??[];
 return <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
  <Link href="/espace/profil" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">← Mon profil</Link>
  <header className="relais-reveal grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8">
   <p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Mon activité · Parc automobile</p><h1 className="font-display text-3xl font-bold sm:text-4xl">Mes véhicules</h1><p className="text-sm leading-relaxed opacity-90">Un carnet privé pour préparer tes véhicules et garder une vue sur les prochaines échéances. Les dates sont déclaratives, aucune modification automatique de la disponibilité.</p>
   {list&&<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[[list.length,"Véhicules"],[list.filter(v=>v.active).length,"Référencés"],[concerns.filter(x=>x==="overdue").length,"Dates échues"],[concerns.filter(x=>x==="soon").length,"À 30 jours"]].map(([n,l])=><div key={l} className="grid gap-1 rounded-xl bg-white/10 p-3"><strong className="font-display text-2xl tabular-nums">{n} </strong><span className="text-xs font-semibold">{l}</span></div>)}</div>}
  </header>
  <Link href="/espace/profil/vehicules/echeances" className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-brand bg-brand-soft px-4 py-3 font-semibold text-brand"><span>Centre de suivi des échéances et justificatifs</span><span aria-hidden="true">→</span></Link>
  {list===null?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Impossible de charger ton inventaire. Réessaie plus tard.</p>:<>
   <details className="rounded-2xl border border-line bg-raised"><summary className="min-h-14 cursor-pointer px-4 py-4 font-bold text-brand">Ajouter un véhicule</summary><AddVehicleForm categories={Object.entries(vehicleCategories)}/></details>
   {!list.length?<section className="rounded-2xl border border-line bg-raised p-6"><h2 className="font-display text-xl font-bold">Ton parc est encore vide</h2><p className="mt-2 text-sm text-muted">Ajoute une fiche privée et renseigne les échéances à ton rythme.</p><Link className="inline-flex min-h-11 items-center font-semibold text-brand underline" href="/espace/facturation">Renseigner le véhicule de facturation</Link></section>:list.map(v=><VehicleCard key={v.id} v={v} today={today}/>)}
  </>}
 </main>;
}
