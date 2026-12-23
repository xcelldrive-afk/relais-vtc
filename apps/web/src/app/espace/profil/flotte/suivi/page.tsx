import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {parseOverviewQuery,readFleetUseOverview,type FleetUseOverview,type OverviewView} from "@/lib/drivers/fleet-use-overview";
import {RespondUseForm} from "../[id]/affectations/use-forms";
export const metadata:Metadata={title:"Suivi de mes créneaux · Relais VTC",robots:{index:false,follow:false}};
const panel="grid min-w-0 gap-4 rounded-3xl border border-line bg-raised p-5 sm:p-6";
const fmt=(v:string)=>new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Paris"}).format(new Date(v));
const labels={pending:"En attente d’accord",accepted:"Créneau accepté",ended:"Créneau retiré",expired:"Expiré",completed:"Créneau passé",suspended:"Accès suspendu"} as const;
const filters:[OverviewView,string][]=[["active","Actifs"],["review","À revoir"],["pending","En attente"],["agreed","Accords"],["history","Historique"]];
const path="/espace/profil/flotte/suivi";
const href=(view:OverviewView,page=1)=>`${path}?vue=${view}&page=${page}`;
function Slot({p}:{p:FleetUseOverview["items"][number]}){
 const attention=p.bucket==="review",active=p.bucket!=="history";
 return <article className={panel}>
  <header className="flex flex-wrap items-start justify-between gap-2"><div className="grid min-w-0 gap-1"><p className="break-words text-xs font-bold uppercase tracking-widest text-brand">{p.team} · {p.direction==="sent"?"Envoyé":"Reçu"}</p><h2 className="break-words font-display text-xl font-bold">{p.vehicle??"Véhicule non visible"}</h2>{p.peer&&<p className="break-words text-sm text-muted">{p.direction==="sent"?"Pour":"De"} : {p.peer}</p>}</div><span className={`h-fit rounded-full px-3 py-2 text-xs font-bold ${attention?"bg-accent-soft text-ink":p.status==="accepted"?"bg-brand-soft text-brand":"bg-sunken text-muted"}`}>{attention?"À revoir":labels[p.status]}</span></header>
  <div className="grid gap-1 rounded-xl bg-sunken p-3 text-sm"><p><strong>Début :</strong> {fmt(p.start)}</p><p><strong>Fin :</strong> {fmt(p.end)}</p><p className="text-xs text-muted">Heure de Paris{p.status==="pending"?` · Réponse avant le ${fmt(p.expires)}`:""}</p></div>
  {p.agenda==="conflict"&&p.direction==="received"&&<div className="grid gap-1 rounded-xl bg-accent-soft p-3 text-sm"><p className="font-bold">Conflit avec ton agenda actuel</p><p>Un changement depuis l’accord peut nécessiter un retrait. Ce diagnostic reste privé et le collègue n’en est pas informé.</p><Link href="/espace/agenda" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">Vérifier mon agenda</Link></div>}
  {p.agenda==="clear"&&p.direction==="received"&&<p className="rounded-xl bg-brand-soft p-3 text-sm text-brand">Aucun conflit détecté dans ton agenda à cette vérification. Cela ne garantit pas la disponibilité du véhicule.</p>}
  {p.status==="suspended"&&<p className="rounded-xl bg-accent-soft p-3 text-sm">Conditions de partage ou de vérification à revoir. Aucune action automatique n’est déclenchée.</p>}
  {p.status==="pending"&&p.direction==="received"&&<RespondUseForm fleet={p.fleet} id={p.id} kind="accept" label="Accepter le créneau"/>}
  {active&&<details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">{p.status==="pending"&&p.direction==="received"?"Refuser":"Retirer le créneau"}</summary><RespondUseForm fleet={p.fleet} id={p.id} kind="end" label="Confirmer le retrait"/></details>}
  <Link href={`/espace/profil/flotte/${p.fleet}/affectations`} className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">Créneaux de cette équipe</Link>
 </article>;
}
export default async function FleetUseOverviewPage({searchParams}:{searchParams:Promise<{vue?:string;page?:string}>}){
 await connection();if(!isDriverPilot(process.env))notFound();const driver=await driverIdOrRedirect(),q=await searchParams,{view,page}=parseOverviewQuery(q.vue,q.page);
 const data=await readFleetUseOverview(driver,view,page).catch(()=>null);
 return <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
  <Link href="/espace/profil/flotte" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">← Mon équipe</Link>
  <header className="relais-reveal grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8"><p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Mon activité · Toutes mes équipes</p><h1 className="font-display text-3xl font-bold sm:text-4xl">Suivi de mes créneaux</h1><p className="text-sm leading-relaxed opacity-90">Retrouve uniquement tes propositions reçues et envoyées. Le contrôle de tes accords reçus est actualisé à l’ouverture, sans modifier l’agenda ni communiquer le diagnostic à tes collègues.</p>{data&&<div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-white/10 p-3"><strong className="block font-display text-2xl tabular-nums">{data.counts.active}</strong><span className="text-xs font-semibold">Créneaux actifs</span></div><div className="rounded-xl bg-white/10 p-3"><strong className="block font-display text-2xl tabular-nums">{data.counts.review}</strong><span className="text-xs font-semibold">À revoir</span></div></div>}</header>
  {!data?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Impossible de charger le suivi. Réessaie plus tard.</p>:<>
   <p className="text-xs text-muted">Vérifié le {fmt(data.checked_at)} (Paris). Il s’agit d’un contrôle ponctuel, pas d’une confirmation de course ni d’une disponibilité garantie.</p>
   <nav aria-label="Filtres des créneaux" className="grid grid-cols-2 gap-2 sm:grid-cols-5">{filters.map(([v,label])=><Link key={v} href={href(v)} aria-current={view===v?"page":undefined} className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-semibold ${view===v?"border-brand bg-brand text-brand-ink":"border-line bg-raised text-ink"}`}><span>{label}</span><strong className="tabular-nums">{data.counts[v]}</strong></Link>)}</nav>
   <section className="grid gap-3"><h2 className="font-display text-xl font-bold">{filters.find(([v])=>v===view)?.[1]} · {data.matched}</h2>
   {data.items.length?data.items.map(p=><Slot key={p.id} p={p}/>):<p className="rounded-2xl border border-line bg-raised p-5 text-sm">{data.matched===0?"Aucun créneau dans ce filtre.":"Aucun créneau sur cette page."}</p>}</section>
   {(page>1||page*20<data.matched)&&<nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-2">{page>1?<Link href={href(view,page-1)} className="min-h-11 content-center font-semibold text-brand underline">Précédente</Link>:<span/>}<span className="text-sm text-muted">Page {page}</span>{page*20<data.matched&&page<9999?<Link href={href(view,page+1)} className="min-h-11 content-center font-semibold text-brand underline">Suivante</Link>:<span/>}</nav>}
  </>}
 </main>;
}
