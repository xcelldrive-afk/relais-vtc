import type {Metadata} from "next";
import Link from "next/link";
import {connection} from "next/server";
import {notFound} from "next/navigation";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {readFleets,type FleetState} from "@/lib/drivers/fleet-teams";
import {FleetForm} from "./fleet-form";
export const metadata:Metadata={title:"Mon équipe · Relais VTC",robots:{index:false,follow:false}};
const panel="grid min-w-0 gap-4 rounded-3xl border border-line bg-raised p-5 sm:p-6";
const exp=(v:string)=>new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium",timeStyle:"short",timeZone:"Europe/Paris"}).format(new Date(v));
function Team({team,verified}:{team:FleetState["teams"][number];verified:boolean}){
 return <article className={panel}>
  <header className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-brand">{team.role==="owner"?"Équipe gérée":"Équipe rejointe"}</p><h2 className="break-words font-display text-2xl font-bold">{team.name}</h2></div><span className="rounded-full bg-brand-soft px-3 py-2 text-xs font-bold text-brand">{team.members.length} membre(s)</span></header>
  <div className="grid gap-2">{team.members.map((m,i)=><div key={m.id??i} className="grid min-w-0 gap-2 rounded-xl border border-line p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="min-w-0 break-words font-semibold">{m.name}{m.me?" · Moi":""}</p><span className="text-xs font-semibold text-muted">{m.role==="owner"?"Responsable":"Membre"}</span></div>
    {m.id&&m.role==="member"&&(team.role==="owner"||m.me)&&<details><summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-brand">{m.me?"Quitter l’équipe":"Retirer ce membre"}</summary><FleetForm kind="remove" values={{fleet:team.id,member:m.id}} label={m.me?"Quitter l’équipe":"Retirer le membre"} confirmation="Je confirme la fin de cette appartenance."/></details>}
  </div>)}</div>
  {team.role==="owner"&&<>{verified&&<details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-bold text-brand">Inviter un chauffeur</summary><p className="mb-3 text-sm text-muted">Demande sa référence privée à un chauffeur vérifié. Il devra accepter dans son propre espace.</p><FleetForm kind="invite" values={{fleet:team.id}} label="Créer l’invitation"/></details>}
  {team.invites.map(i=><details key={i.id} className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer break-words font-semibold">Invitation en attente · {i.name}</summary><p className="mb-3 text-xs text-muted">Expire le {exp(i.expires)} (Paris).</p><FleetForm kind="revoke" values={{invite:i.id}} label="Retirer l’invitation" confirmation="Je confirme le retrait de cette invitation."/></details>)}</>}
 </article>;
}
export default async function FleetPage(){
 await connection();if(!isDriverPilot(process.env))notFound();const id=await driverIdOrRedirect();const state=await readFleets(id).catch(()=>null);
 return <main className="mx-auto grid w-full max-w-4xl gap-5 px-5 py-8">
  <Link href="/espace/profil" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand underline">← Mon profil</Link>
  <header className="relais-reveal grid gap-3 rounded-3xl bg-ink px-5 py-6 text-surface sm:p-8"><p className="text-xs font-bold uppercase tracking-widest text-brand-soft">Mon activité · Flotte</p><h1 className="font-display text-3xl font-bold sm:text-4xl">Mon équipe</h1><p className="text-sm leading-relaxed opacity-90">Travaille avec tes collègues tout en gardant ton activité privée. Rejoindre une équipe ne partage ni les clients, ni les revenus, ni les documents, ni les courses.</p>{state&&<div className="grid grid-cols-2 gap-3">{[[state.teams.length,"Équipes"],[state.invitations.length,"Invitations reçues"]].map(([n,l])=><div key={l} className="rounded-xl bg-white/10 p-3"><strong className="block font-display text-2xl tabular-nums">{n}</strong><span className="text-xs font-semibold">{l}</span></div>)}</div>}</header>
  {state===null?<p role="alert" className="rounded-2xl bg-accent-soft p-4">Impossible de charger tes équipes. Réessaie plus tard.</p>:<>
   {!state.verified&&<p className="rounded-2xl bg-accent-soft p-4 text-sm">La création et l’acceptation sont réservées aux profils chauffeurs vérifiés. Tu peux toujours quitter une équipe ou décliner une invitation.</p>}
   {state.verified&&<section className={panel}><h2 className="font-display text-xl font-bold">Ma référence chauffeur</h2><p className="text-sm text-muted">Communique cette référence uniquement au responsable qui souhaite t’inviter.</p>{state.reference?<code className="select-all break-all rounded-xl bg-sunken p-3 text-sm">{state.reference}</code>:<FleetForm kind="reference" label="Créer ma référence privée"/>}</section>}
   {state.invitations.map(i=><article key={i.id} className={panel}><p className="text-xs font-bold uppercase tracking-widest text-brand">Invitation reçue</p><h2 className="break-words font-display text-2xl font-bold">{i.name}</h2><p className="break-words text-sm text-muted">Responsable : {i.owner} · Jusqu’au {exp(i.expires)} (Paris).</p>{state.verified&&<FleetForm kind="accept" values={{invite:i.id}} label="Rejoindre cette équipe" confirmation="J’accepte de montrer mon nom professionnel aux membres de cette équipe."/>}<details><summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-brand">Décliner</summary><FleetForm kind="revoke" values={{invite:i.id}} label="Décliner l’invitation" confirmation="Je confirme mon refus."/></details></article>)}
   {state.teams.map(team=><Team key={team.id} team={team} verified={state.verified}/>)}
   {state.verified&&!state.teams.some(t=>t.role==="owner")&&<section className={panel}><h2 className="font-display text-xl font-bold">Créer mon équipe</h2><p className="text-sm text-muted">Gère les invitations et les membres sans modifier leurs droits personnels. Les affectations et véhicules partagés viendront dans une étape dédiée.</p><FleetForm kind="create" label="Créer mon équipe"/></section>}
  </>}
 </main>;
}
