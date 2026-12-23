"use client";
import {useActionState} from "react";
import {formatEuros,formatParis} from "@relais/shared";
import type {OwnerPublication} from "@/lib/network-publication";
import {FormMessage,SubmitButton} from "@/components/form";
import {publishQuotesAction} from "./network-publication-action";
export function NetworkPublicationForm({data,reference,converted=false}:{data:OwnerPublication;reference:string;converted?:boolean}){
 const [state,action]=useActionState(publishQuotesAction,null);
 const published=data.items.filter(i=>i.published),available=data.items.filter(i=>i.available);
 return <section className="grid min-w-0 grid-cols-1 gap-3 rounded-[1.5rem] border border-hairline bg-raised p-5">
  <p className="text-xs font-bold uppercase tracking-widest text-brand">Choix du passager · Pilote</p>
  <h2 className="font-display text-xl font-bold">{converted?"Proposition retenue":data.selected_id?"Préférence du passager reçue":data.published_at?"Propositions publiées":"Partager les propositions"}</h2>
  {data.state==="ready"&&available.length>0?<form action={action} className="grid min-w-0 grid-cols-1 gap-3">
   <input type="hidden" name="reference" value={reference}/>
   <p className="text-sm text-muted">Choisis les montants à montrer au passager identifié. Les commissions et les revenus chauffeur restent privés. Les propositions publiées ne sont pas modifiables.</p>
   <fieldset className="grid gap-2"><legend className="sr-only">Choisir les propositions à publier</legend>{available.map(item=><label key={item.id} className="flex min-h-12 flex-wrap items-center gap-2 rounded-xl bg-sunken p-3"><input type="checkbox" name="invite" value={item.id} className="size-5 shrink-0"/><span className="min-w-0 flex-1 break-words font-semibold">{item.company}</span><strong className="text-brand">{formatEuros(item.total_cents)} TTC</strong></label>)}</fieldset>
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="ack" required className="mt-1 size-4 shrink-0"/>Je publie ces indications au passager sans confirmer la course.</label>
   <FormMessage state={state}/><SubmitButton pending="Publication…">Publier les propositions</SubmitButton>
  </form>:published.length>0?<ul className="grid gap-2">{published.map(item=><li key={item.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl p-3 ${data.selected_id===item.id?"bg-brand-soft":"bg-sunken"}`}><div className="min-w-0"><strong className="break-words">{item.company}</strong>{data.selected_id===item.id&&<p className="text-xs font-semibold text-brand">Choisie par le passager</p>}</div><strong>{formatEuros(item.total_cents)} TTC</strong></li>)}</ul>:<p className="text-sm text-muted">Aucune proposition publiable pour le moment.</p>}
  {data.expires_at&&<p className="text-xs text-muted">Échéance : {formatParis(new Date(data.expires_at))}.</p>}
  {!converted&&["expired","stale","closed"].includes(data.state)&&<p className="rounded-xl bg-accent-soft p-3 text-sm">Cette comparaison n’est plus active. Ne confirme pas une course sur cette base.</p>}
  <p className="text-xs text-muted">{converted?"La comparaison est archivée ; consulte le suivi de l’offre ci-dessous.":"Le choix du passager reste une préférence à valider séparément. Le statut de réservation, le prix enregistré, l’assignation et les paiements restent inchangés."}</p>
 </section>;
}
