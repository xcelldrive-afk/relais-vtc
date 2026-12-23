"use client";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import {payPilotAction} from "./actions";
import {formatEuros} from "@relais/shared";
export function CheckoutForm({reference,snapshot,cents,pending}:{reference:string;snapshot:string;cents:number;pending:boolean}){
 const [state,action]=useActionState(payPilotAction,null);
 return <form action={action} className="grid min-w-0 gap-4">
  <input type="hidden" name="reference" value={reference}/><input type="hidden" name="snapshot" value={snapshot}/><input type="hidden" name="cents" value={cents}/>
  <label className="flex items-start gap-3 text-sm"><input type="checkbox" required name="ack" className="mt-1 size-4 shrink-0"/>Je confirme ce trajet, le chauffeur et le montant de {formatEuros(cents)}, pour une simulation uniquement.</label>
  <FormMessage state={state}/><SubmitButton pending="Ouverture sécurisée…">{pending?"Reprendre le paiement de test":`Payer ${formatEuros(cents)} · TEST`}</SubmitButton>
 </form>;
}
