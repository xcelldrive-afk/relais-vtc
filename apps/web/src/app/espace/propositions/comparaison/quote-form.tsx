"use client";
import {useActionState,useState} from "react";
import {formatEuros,computeSplit,PLATFORM_FEE_BP} from "@relais/shared";
import {answerNetworkQuoteAction} from "./actions";
import {FormMessage,SubmitButton} from "@/components/form";
export function NetworkQuoteReply({id,commission}:{id:string;commission:number}){
 const [state,action]=useActionState(answerNetworkQuoteAction,null);
 const [raw,setRaw]=useState("");
 const n=Number(raw.replace(",","."));
 const estimate=Number.isFinite(n)&&n>=1&&n<=10000?computeSplit({totalCents:Math.round(n*100),platformFeeBp:PLATFORM_FEE_BP.share,sharerCommissionBp:commission}).driverCents:null;
 return <div className="grid min-w-0 grid-cols-1 gap-3">
  <form action={action} className="grid min-w-0 grid-cols-1 gap-3">
   <input type="hidden" name="invite" value={id}/><input type="hidden" name="mode" value="quote"/>
   <label className="grid min-w-0 grid-cols-1 gap-1 text-sm font-semibold">Montant TTC proposé au client (en €)<input name="amount" value={raw} onChange={e=>setRaw(e.target.value)} required inputMode="decimal" placeholder="70,00" className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-xl font-bold"/></label>
   {estimate!==null&&<p className="rounded-xl bg-brand-soft p-3 text-sm text-brand">Ton montant chauffeur estimé après frais et commission : <strong>{formatEuros(estimate)}</strong>.</p>}
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" required name="ack" className="mt-1 size-4"/>Je transmets une indication tarifaire, pas une acceptation de course.</label>
   <SubmitButton pending="Enregistrement…">Proposer ce montant</SubmitButton>
  </form>
  <form action={action} className="grid"><input type="hidden" name="invite" value={id}/><input type="hidden" name="mode" value="decline"/><button className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold" type="submit">Décliner la demande</button></form>
  <FormMessage state={state}/>
 </div>;
}
