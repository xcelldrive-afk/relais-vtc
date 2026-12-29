"use client";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import {requestChangeAction} from "./actions";

export function ChangeForm({reference,request}:{reference:string;request:string}){
 const [state,action]=useActionState(requestChangeAction,null);
 return <form action={action} className="grid gap-4 rounded-3xl border border-line bg-raised p-5">
  <input type="hidden" name="reference" value={reference}/><input type="hidden" name="request" value={request}/>
  <fieldset className="grid gap-2"><legend className="mb-2 font-display text-xl font-bold">Que souhaitez-vous faire ?</legend>
   <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-sm font-semibold"><input name="kind" value="modify" type="radio" required defaultChecked/>Demander une modification</label>
   <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line p-3 text-sm font-semibold"><input name="kind" value="cancel" type="radio" required/>Demander une annulation</label>
  </fieldset>
  <label className="grid gap-2 text-sm font-semibold">Votre demande (500 caractères au plus)
   <textarea name="note" maxLength={500} required rows={4} placeholder="Décrivez le changement souhaité." className="w-full rounded-xl border border-line bg-surface p-3 text-base font-normal"/>
  </label>
  <p className="text-xs text-muted">N’indiquez aucun numéro de carte bancaire ni justificatif d’identité.</p>
  <label className="flex min-h-12 items-start gap-3 rounded-xl bg-sunken p-3 text-sm"><input name="ack" type="checkbox" required className="mt-1 shrink-0"/>Je comprends que la demande n’annule ni ne modifie la réservation automatiquement.</label>
  <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Envoyer la demande à mon chauffeur</SubmitButton>
 </form>;
}
