"use client";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import type {FleetUseState} from "@/lib/drivers/fleet-use";
import {proposeUseAction,respondUseAction} from "./actions";
const control="min-h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-base text-ink focus:border-brand focus:ring-2 focus:ring-brand-soft";
export function ProposeUseForm({fleet,request,vehicles,recipients,min,max}:{fleet:string;request:string;vehicles:FleetUseState["own"];recipients:FleetUseState["recipients"];min:string;max:string}){
 const [state,action]=useActionState(proposeUseAction.bind(null,fleet),null);
 return <form action={action} className="grid gap-3 p-4 sm:p-5"><input type="hidden" name="request" value={request}/>
  <label className="grid min-w-0 gap-1 text-sm font-semibold">Mon véhicule partagé<select name="share" required className={control}><option value="">Choisir un véhicule</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.name}{v.plate?" · "+v.plate:""}</option>)}</select></label>
  <label className="grid min-w-0 gap-1 text-sm font-semibold">Chauffeur vérifié<select name="target" required className={control}><option value="">Choisir un collègue</option>{recipients.map(r=><option key={r.context} value={r.context}>{r.name}</option>)}</select></label>
  <div className="grid gap-3 sm:grid-cols-2"><label className="grid min-w-0 gap-1 text-sm font-semibold">Début (heure de Paris)<input type="datetime-local" name="start" min={min} max={max} required className={control}/></label><label className="grid min-w-0 gap-1 text-sm font-semibold">Fin (heure de Paris)<input type="datetime-local" name="end" min={min} max={max} required className={control}/></label></div>
  <p className="text-sm text-muted">De maintenant à 31 jours, 24 h maximum. La proposition expire au plus tard dans 24 h ou au début du créneau.</p>
  <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-brand" name="confirm" required value="yes"/><span>Je propose ce créneau au collègue nommé, sans confirmer une autorisation d’usage ou une course.</span></label>
  <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Proposer un créneau</SubmitButton>
 </form>;
}
export function RespondUseForm({fleet,id,kind,label}:{fleet:string;id:string;kind:"accept"|"end";label:string}){
 const [state,action]=useActionState(respondUseAction.bind(null,fleet,id,kind),null);
 return <form action={action} className="grid gap-3 pt-3"><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-brand" name="confirm" required value="yes"/><span>{kind==="accept"?"J’accepte cette préparation de créneau. Je dois encore confirmer les conditions d’usage et de disponibilité.":"Je confirme le retrait de cette proposition interne."}</span></label><FormMessage state={state}/><SubmitButton pending="Enregistrement…">{label}</SubmitButton></form>;
}
