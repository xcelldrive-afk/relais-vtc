import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {isFleetId} from "@/lib/drivers/fleet-vehicles";
import {readFleetDashboard,type FleetDashboard} from "@/lib/drivers/fleet-dashboard";
import {vehicleCategories} from "@/lib/drivers/vehicle-inventory";
export const metadata:Metadata={title:"Tableau de bord flotte · Relais VTC",robots:{index:false,follow:false}};

const panel="grid min-w-0 content-start gap-4 rounded-3xl border border-line bg-raised p-5 sm:p-6";
const action="relais-action inline-flex min-h-12 items-center justify-between gap-3 rounded-xl border border-line px-4 font-semibold text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
function Metric({label,value,detail}:{label:string;value:number;detail:string}){
 return <div className="grid min-w-0 gap-1 rounded-2xl bg-white/10 p-4"><dt className="text-sm font-semibold">{label}</dt><dd className="grid gap-1"><span className="font-display text-4xl font-semibold leading-none tabular-nums">{value}</span><span className="text-xs leading-relaxed opacity-80">{detail}</span></dd></div>;
}
function FleetComposition({data}:{data:FleetDashboard["vehicles"]}){
 return <section className={panel+" relais-fleet-stage"} style={{animationDelay:"100ms"}} aria-labelledby="parc">
  <div><p className="text-xs font-bold uppercase tracking-widest text-brand">Composition du parc</p><h2 id="parc" className="mt-1 font-display text-2xl font-bold">Véhicules partagés</h2><p className="mt-1 text-sm leading-relaxed text-muted">Visibilité consentie et actuelle. Le parc ne confirme pas la disponibilité des véhicules.</p></div>
  {data.total===0?<p className="rounded-2xl bg-sunken p-4 text-sm text-muted">Aucun véhicule partagé pour le moment.</p>:<>
   <div className="flex items-center gap-4 rounded-2xl bg-sunken p-4"><span className="font-display text-4xl font-semibold tabular-nums text-brand">{data.total}</span><span className="text-sm font-semibold">véhicule{data.total===1?"":"s"} visible{data.total===1?"":"s"} dans cette équipe</span></div>
   <ul className="grid gap-4">{(Object.keys(vehicleCategories) as (keyof typeof vehicleCategories)[]).map((category,i)=><li key={category} className="grid gap-2"><div className="flex justify-between gap-2 text-sm"><span className="font-semibold">{vehicleCategories[category]}</span><span className="tabular-nums font-bold">{data.byCategory[category]}</span></div><div className="h-2 overflow-hidden rounded-full bg-sunken" aria-hidden="true"><div className="relais-fleet-bar h-full origin-left rounded-full bg-brand" style={{width:`${data.byCategory[category]/data.total*100}%`,animationDelay:`${140+i*45}ms`}}/></div></li>)}</ul>
   <div className="grid grid-cols-2 gap-3 border-t border-line pt-4"><div className="rounded-xl bg-sunken p-3"><strong className="block font-display text-2xl tabular-nums">{data.upToFour}</strong><span className="text-xs font-semibold text-muted">1 à 4 places</span></div><div className="rounded-xl bg-sunken p-3"><strong className="block font-display text-2xl tabular-nums">{data.fiveOrMore}</strong><span className="text-xs font-semibold text-muted">5 à 8 places</span></div></div>
  </>}
 </section>;
}
export default async function FleetDashboardPage({params}:{params:Promise<{id:string}>}){
 await connection();if(!isDriverPilot(process.env))notFound();
 const driver=await driverIdOrRedirect(),{id}=await params;if(!isFleetId(id))notFound();
 const result=await readFleetDashboard(driver,id).then(data=>({data,error:false as const})).catch(()=>({data:null,error:true as const}));
 if(!result.error&&result.data===null)notFound();const data=result.data;
 return <main className="mx-auto grid w-full max-w-5xl gap-5 px-4 py-8 sm:px-6">
  <Link href="/espace/profil/flotte" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">← Mon équipe</Link>
  <header className="relais-fleet-stage grid min-w-0 gap-5 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8">
   <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Espace gestion · Flotte</p>{data&&<span className="rounded-full border border-white/25 px-3 py-1.5 text-xs font-semibold">{data.role==="owner"?"Responsable":"Gestionnaire délégué"}</span>}</div>
   <div className="min-w-0"><h1 className="break-words font-display text-3xl font-bold leading-tight sm:text-4xl">{data?.name??"Tableau de bord flotte"}</h1><p className="mt-2 text-sm leading-relaxed opacity-90">{data?.role==="manager"?"Pilote tes propres invitations et consulte le parc consenti de l’équipe.":"Une vision claire de ton équipe, des invitations et du parc consenti."}</p></div>
   {data&&<dl className="grid gap-3 sm:grid-cols-3"><Metric label="Membres" value={data.members} detail="Dans cette équipe"/><Metric label={data.role==="owner"?"Invitations en attente":"Mes invitations"} value={data.invitations.pending} detail="Valides, non acceptées"/><Metric label="Parc partagé" value={data.vehicles.total} detail="Visibilité uniquement"/></dl>}
  </header>
  {!data?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Impossible de charger le tableau de bord. Réessaie plus tard.</p>:<>
   <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
    <FleetComposition data={data.vehicles}/>
    <div className="grid min-w-0 content-start gap-5">
     {data.role==="owner"&&data.delegations&&<section className={panel+" relais-fleet-stage"} style={{animationDelay:"150ms"}}><div><p className="text-xs font-bold uppercase tracking-widest text-brand">Organisation</p><h2 className="mt-1 font-display text-xl font-bold">Délégations de gestion</h2></div><dl className="divide-y divide-line">
      {([[data.delegations.active,"Gestionnaires actifs"],[data.delegations.pending,"En attente d’accord"],[data.delegations.suspended,"Droits suspendus"],[data.invitations.suspended,"Invitations suspendues"]] as const).map(([n,label])=><div key={label} className="flex items-center justify-between gap-3 py-3"><dt className="text-sm font-semibold">{label}</dt><dd className="font-display text-2xl font-bold tabular-nums">{n}</dd></div>)}
     </dl><p className="text-xs leading-relaxed text-muted">Une délégation ne donne pas accès aux informations privées des chauffeurs.</p></section>}
     <section className={panel+" relais-fleet-stage"} style={{animationDelay:"200ms"}}><h2 className="font-display text-xl font-bold">Accès rapides</h2>
      <Link href="/espace/profil/flotte" className={action}>{data.role==="owner"?"Gérer l’équipe":"Gérer mes invitations"}<span aria-hidden="true">→</span></Link>
      <Link href={`/espace/profil/flotte/${id}/vehicules`} className={action}>Consulter le parc<span aria-hidden="true">→</span></Link>
      <Link href={`/espace/profil/flotte/${id}/affectations`} className={action}>Voir les créneaux<span aria-hidden="true">→</span></Link>
     </section>
    </div>
   </div>
   <p className="rounded-2xl border border-line bg-sunken p-4 text-sm leading-relaxed text-muted">Données de cette équipe uniquement, à l’ouverture de la page. Ni chiffre d’affaires, ni clients, ni plaques, ni détails d’agenda des collègues ne figurent dans ce tableau.</p>
  </>}
 </main>;
}
