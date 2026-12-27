"use client";
import {useActionState} from "react";
import {openNetworkRoundAction} from "./network-quote-actions";
import {FormMessage,SubmitButton} from "@/components/form";
export function NetworkQuoteForm({reference,targets}:{reference:string;targets:{id:string;company:string}[]}){
 const [state,action]=useActionState(openNetworkRoundAction,null);
 return <form action={action} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
  <input type="hidden" name="reference" value={reference}/>
  <h2 className="font-display text-xl font-bold">Solliciter plusieurs montants</h2>
  <p className="text-sm text-muted">Sélectionnez 2 à 5 chauffeurs de la présélection. Chacun répond dans son espace, sans voir les autres montants. Durée : 30 minutes maximum.</p>
  <fieldset className="grid max-h-64 gap-1 overflow-y-auto"><legend className="sr-only">Chauffeurs qualifiés</legend>{targets.map(t=><label key={t.id} className="flex min-h-11 items-center gap-3 rounded-xl bg-sunken px-3 py-2"><input type="checkbox" className="size-5 shrink-0" name="target" value={t.id}/><span className="break-words font-semibold">{t.company}</span></label>)}</fieldset>
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="ack" required className="mt-1 size-4"/>Je confirme une sollicitation interne sans engagement ni changement du prix client.</label>
  <FormMessage state={state}/><SubmitButton pending="Ouverture…">Ouvrir la comparaison</SubmitButton>
 </form>;
}
