import { Back, btn, group, Notice, Row } from "@/components/ui";
import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {VehiclePhotos} from "@/app/espace/facturation/vehicle-photos";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {hasFullApp} from "@/lib/pilot-config";
import {storageConfigured} from "@/lib/storage";
import {listVehiclePhotos} from "@/lib/vehicles/photos";
import {dateLabels,dueState,listVehicles,parisToday,vehicleCategories,type VehicleDates,type InventoryVehicle} from "@/lib/drivers/vehicle-inventory";
import {AddVehicleForm,RideVehicleForm,VehicleDatesForm,VehicleCardForm} from "./vehicle-forms";
export const metadata:Metadata={title:"Mes véhicules · Relais VTC",robots:{index:false,follow:false}};
const fields=Object.entries(dateLabels) as [keyof VehicleDates,string][];
const badge={unknown:"Non renseignée",overdue:"Échue",soon:"Dans les 30 jours",later:"Date renseignée"} as const;
function dateText(date:string|null){return date?date.split("-").reverse().join("/"):"—";}
function VehicleCard({v,today}:{v:InventoryVehicle;today:string}){
 return <article id={`vehicule-${v.id}`} className="grid min-w-0 gap-5 rounded-2xl border border-line bg-raised p-5 sm:p-6">
  <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="break-words text-2xl">{v.make} {v.model}</h2><p className="mt-1 text-sm text-muted">{vehicleCategories[v.category]}, {v.plate??"immatriculation non renseignée"}</p><p className="text-sm text-muted">{v.seats} places passager, {v.luggage===null?"bagages à renseigner":`${v.luggage} valises standard`}</p></div><span className={`rounded-lg px-2.5 py-1 text-sm font-medium ${v.active?"bg-brand-soft text-brand":"bg-sunken text-muted"}`}>{v.active?"Véhicule de tes courses":"En réserve"}</span></div>
  <RideVehicleForm vehicle={v.id} active={v.active}/>
  <dl className="divide-y divide-hairline border-y border-hairline">{fields.map(([key,label])=>{const state=dueState(v[key],today);return <div key={key} className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5"><dt className="text-sm text-muted">{label}</dt><dd className="flex items-center gap-2 text-sm">{v[key]&&<span className="font-medium tabular-nums">{dateText(v[key])}</span>}{state!=="later"&&<span className={state==="unknown"?"text-muted":"rounded-lg bg-accent-soft px-2.5 py-1 font-medium text-ink"}>{badge[state]}</span>}</dd></div>;})}</dl>
  <details><summary className="min-h-11 cursor-pointer content-center font-medium">Modifier la fiche</summary><VehicleCardForm vehicle={v} categories={Object.entries(vehicleCategories)}/></details>
  <details><summary className="min-h-11 cursor-pointer content-center font-medium">Modifier les échéances</summary><VehicleDatesForm key={`${v.id}-${v.revision}`} vehicle={v} fields={fields}/></details>
  <nav aria-label={`Dossier de ${v.make} ${v.model}`} className="flex flex-wrap gap-x-6"><Link href={`/espace/profil/vehicules/${v.id}/entretien`} className={btn.quiet}>Carnet d’entretien</Link><Link href={`/espace/profil/vehicules/${v.id}/pieces`} className={btn.quiet}>Justificatifs du véhicule</Link></nav>
 </article>;
}
export default async function VehiclesPage(){
 await connection();if(!hasFullApp(process.env))notFound();const id=await driverIdOrRedirect();
 const enabled=storageConfigured();
 const [list,photos]=await Promise.all([listVehicles(id).catch(()=>null),enabled?listVehiclePhotos(id).catch(()=>null):null]),today=parisToday();
 const concerns=list?.flatMap(v=>fields.map(([k])=>dueState(v[k],today)))??[];
 const overdue=concerns.filter(x=>x==="overdue").length,soon=concerns.filter(x=>x==="soon").length;
 return <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
  <Back href="/espace/profil">Mon profil</Back>
  <header className="grid min-w-0 gap-2"><h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mes véhicules</h1><p className="max-w-prose text-muted">Celui de tes courses est visible par tes clients. Les autres restent en réserve, et tes échéances privées.</p>
   {(overdue>0||soon>0)&&<Notice>{[overdue>0&&`${overdue} ${overdue>1?"dates échues":"date échue"}`,soon>0&&`${soon} ${soon>1?"échéances":"échéance"} dans les 30 jours`].filter(Boolean).join(", ")}.</Notice>}
  </header>
  <div className={group}><Row href="/espace/profil/vehicules/echeances">Échéances et justificatifs</Row></div>
  {list===null?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Impossible de charger ton inventaire. Réessaie plus tard.</p>:<>
   <details open={!list.length} className="rounded-2xl border border-line bg-raised"><summary className="min-h-14 cursor-pointer px-4 py-4 font-bold text-brand">Ajouter un véhicule</summary><AddVehicleForm categories={Object.entries(vehicleCategories)} first={!list.some(v=>v.active)}/></details>
   {photos&&<section aria-labelledby="photos" className="grid scroll-mt-24 gap-3 rounded-2xl border border-line bg-raised p-5 sm:p-6"><h2 id="photos" className="text-xl">Photos du véhicule de tes courses</h2><VehiclePhotos photos={photos.photos} enabled hasVehicle/></section>}
   {list.map(v=><VehicleCard key={v.id} v={v} today={today}/>)}
  </>}
 </main>;
}
