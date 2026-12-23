"use client";
import {useActionState} from "react";
import {formatEuros} from "@relais/shared";
import {FormMessage,SubmitButton} from "@/components/form";
import {confirmPassengerQuoteAction} from "./actions";
export function PassengerConfirmQuoteForm({reference,invite,cents}:{reference:string;invite:string;cents:number}){
 const [state,action]=useActionState(confirmPassengerQuoteAction,null);
 return <form action={action} className="grid min-w-0 grid-cols-1 gap-4 rounded-[1.4rem] border border-brand/30 bg-raised p-5">
  <div><p className="text-xs font-bold uppercase tracking-widest text-brand">Votre accord</p><h2 className="mt-1 font-display text-2xl font-bold">Confirmer le devis</h2><p className="mt-1 text-sm text-muted">Montant total : <strong className="text-ink">{formatEuros(cents)} TTC</strong>. Le chauffeur doit encore accepter la course.</p></div>
  <input type="hidden" name="reference" value={reference}/><input type="hidden" name="invite" value={invite}/><input type="hidden" name="cents" value={cents}/>
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" required name="ack" className="mt-1 size-4 shrink-0"/>J’accepte ce prix et demande que la course soit proposée au chauffeur sélectionné, sous réserve de son acceptation.</label>
  <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Confirmer le devis de {formatEuros(cents)}</SubmitButton>
  <p className="text-xs text-muted">Aucun paiement n’est effectué sur cet écran.</p>
 </form>;
}
