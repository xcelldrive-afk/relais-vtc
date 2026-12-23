"use client";
import {useActionState} from "react";
import {formatEuros} from "@relais/shared";
import {FormMessage,SubmitButton} from "@/components/form";
import {consentPassengerRepriceAction} from "./actions";
export function PassengerRepriceForm({reference,invite,previous,cents}:{reference:string;invite:string;previous:number;cents:number}){
 const [state,action]=useActionState(consentPassengerRepriceAction,null);
 return <form action={action} className="relais-reveal grid min-w-0 grid-cols-1 gap-4 rounded-[1.4rem] border border-brand/30 bg-raised p-5">
  <div><p className="text-xs font-bold uppercase tracking-widest text-brand">Un nouveau prix</p><h2 className="mt-1 font-display text-2xl font-bold">Vérifiez le nouveau devis</h2><p className="mt-2 text-sm text-muted">Le montant proposé diffère du prix initial. Votre accord ne remplace pas encore la réservation.</p></div>
  <div className="grid min-w-0 grid-cols-1 gap-2 min-[360px]:grid-cols-2">
   <div className="min-w-0 rounded-xl bg-sunken p-3"><p className="text-xs font-semibold text-muted">Prix initial confirmé</p><p className="break-words font-display text-xl font-bold">{formatEuros(previous)} TTC</p></div>
   <div className="min-w-0 rounded-xl bg-brand-soft p-3"><p className="text-xs font-semibold text-brand">Nouveau prix proposé</p><p className="break-words font-display text-xl font-bold text-brand">{formatEuros(cents)} TTC</p><p className="mt-1 text-xs text-brand">{cents<previous?"Économie":"Supplément"} : {formatEuros(Math.abs(cents-previous))}</p></div>
  </div>
  <input type="hidden" name="reference" value={reference}/><input type="hidden" name="invite" value={invite}/><input type="hidden" name="previousCents" value={previous}/><input type="hidden" name="cents" value={cents}/>
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" required name="ack" className="mt-1 size-4 shrink-0"/>J’accepte le prix de {formatEuros(cents)} TTC et demande la préparation du nouveau dossier, sous réserve d’une validation et de l’acceptation du chauffeur.</label>
  <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Accepter le nouveau prix</SubmitButton>
  <p className="text-xs text-muted">Le dossier initial reste inchangé. Aucun paiement n’est effectué.</p>
 </form>;
}
