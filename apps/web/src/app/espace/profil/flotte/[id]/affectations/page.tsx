import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {randomUUID} from "node:crypto";
import {toParisLocal} from "@relais/shared";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {isFleetId} from "@/lib/drivers/fleet-vehicles";
import {readFleetUse,type FleetUseState} from "@/lib/drivers/fleet-use";
import {ProposeUseForm,RespondUseForm} from "./use-forms";
export const metadata:Metadata={title:"Créneaux internes · Relais VTC",robots:{index:false,follow:false}};
const panel="grid min-w-0 gap-4 rounded-3xl border border-line bg-raised p-5 sm:p-6";
const fmt=(v:string)=>new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Paris"}).format(new Date(v));
const labels={pending:"En attente d’accord",accepted:"Créneau accepté",ended:"Créneau retiré",expired:"Expiré",completed:"Créneau passé",suspended:"Accès suspendu"} as const;
function Proposal({p,fleet,canAct}:{p:FleetUseState["proposals"][number];fleet:string;canAct:boolean}){
 const canEnd=["pending","accepted","suspended"].includes(p.status);
 return <article className={panel}><div className="flex flex-wrap justify-between gap-2"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-brand">{p.direction==="sent"?"Proposition envoyée":"Proposition reçue"}</p><h3 className="break-words font-display text-xl font-bold">{p.vehicle??"Véhicule non visible"}</h3>{p.peer&&<p className="break-words text-sm text-muted">{p.direction==="sent"?"Pour":"De"} : {p.peer}</p>}</div><span className={`h-fit rounded-full px-3 py-2 text-xs font-bold ${p.status==="accepted"?"bg-brand-soft text-brand":"bg-sunken text-muted"}`}>{labels[p.status]}</span></div>
  <div className="grid gap-2 rounded-xl bg-sunken p-3 text-sm"><p><span className="font-semibold">Début :</span> {fmt(p.start)}</p><p><span className="font-semibold">Fin :</span> {fmt(p.end)}</p><p className="text-xs text-muted">Heure de Paris{p.status==="pending"?` · Réponse avant le ${fmt(p.expires)}`:""}</p></div>
  {p.status==="accepted"&&<p className="text-sm text-muted">Accord de préparation uniquement. Ni disponibilité garantie, ni droit d’usage, ni réservation.</p>}
  {p.status==="pending"&&p.direction==="received"&&canAct&&<RespondUseForm fleet={fleet} id={p.id} kind="accept" label="Accepter le créneau"/>}
  {canEnd&&<details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">{p.status==="pending"&&p.direction==="received"?"Refuser":"Retirer le créneau"}</summary><RespondUseForm fleet={fleet} id={p.id} kind="end" label="Confirmer le retrait"/></details>}
 </article>;
}
export default async function FleetUsePage({params}:{params:Promise<{id:string}>}){
 await connection();if(!isDriverPilot(process.env))notFound();const driver=await driverIdOrRedirect(),{id}=await params;if(!isFleetId(id))notFound();
 const result=await readFleetUse(driver,id).then(data=>({data,error:false as const})).catch(()=>({data:null,error:true as const}));if(!result.error&&result.data===null)notFound();const data=result.data,now=new Date();
 return <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
  <Link href="/espace/profil/flotte" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">← Mon équipe</Link>
  <header className="relais-reveal grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8"><p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Mon équipe · Créneaux internes</p><h1 className="break-words font-display text-3xl font-bold sm:text-4xl">{data?.name??"Créneaux internes"}</h1><p className="text-sm leading-relaxed opacity-90">Prépare une mise à disposition avec un collègue. Le créneau reste interne : aucune réservation, affectation de course, disponibilité ou autorisation d’usage n’est confirmée. À l’acceptation, l’agenda actuel du destinataire est contrôlé, mais il peut évoluer.</p>{data&&<div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-white/10 p-3"><strong className="block font-display text-2xl tabular-nums">{data.proposals.filter(p=>p.status==="pending").length}</strong><span className="text-xs font-semibold">En attente</span></div><div className="rounded-xl bg-white/10 p-3"><strong className="block font-display text-2xl tabular-nums">{data.proposals.filter(p=>p.status==="accepted").length}</strong><span className="text-xs font-semibold">Accords internes</span></div></div>}</header>
  {!data?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Impossible de charger les créneaux. Réessaie plus tard.</p>:<>
   {!data.can_propose?<p className="rounded-2xl bg-accent-soft p-4 text-sm">Préparation suspendue : seuls les profils vérifiés peuvent proposer ou accepter un créneau. Tu peux toujours retirer tes propositions.</p>:data.own.length&&data.recipients.length?<details className="rounded-2xl border border-line bg-raised"><summary className="min-h-14 cursor-pointer px-4 py-4 font-bold text-brand">Proposer un créneau</summary><ProposeUseForm fleet={data.id} request={randomUUID()} vehicles={data.own} recipients={data.recipients} min={toParisLocal(now)} max={toParisLocal(new Date(+now+31*86400000))}/></details>:<div className={panel}><p className="text-sm text-muted">Pour proposer un créneau, il faut un véhicule dont tu as partagé la visibilité et un collègue vérifié dans cette équipe.</p><Link className="inline-flex min-h-11 items-center font-semibold text-brand underline" href={`/espace/profil/flotte/${data.id}/vehicules`}>Voir mes véhicules partagés</Link></div>}
   <section className="grid gap-3"><h2 className="font-display text-xl font-bold">Mes propositions</h2><p className="text-sm text-muted">Seuls toi et ton interlocuteur voient vos propositions. Le responsable de flotte n’obtient aucun accès supplémentaire.</p>{data.limited&&<p className="text-sm text-muted">Affichage limité à 100 propositions, créneaux actifs en priorité.</p>}{data.proposals.length?data.proposals.map(p=><Proposal key={p.id} p={p} fleet={id} canAct={data.can_propose}/>):<p className="rounded-2xl border border-line bg-raised p-5 text-sm">Aucune proposition pour le moment.</p>}</section>
  </>}
 </main>;
}
