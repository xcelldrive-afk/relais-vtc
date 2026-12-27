"use client";
import { useActionState } from "react";
import type { CommissionChoice } from "@/lib/dispatch/commission-choice";
import { FormMessage,SubmitButton } from "@/components/form";
import { saveDispatchCommissionAction } from "./commission-actions";

export function DispatchCommissionChoice({bookingId,choice}:{bookingId:string;choice:CommissionChoice}){
  const [state,action]=useActionState(saveDispatchCommissionAction.bind(null,bookingId),null);
  const current=choice.commissionBp===null?"":String(choice.commissionBp/100);
  const rates=Array.from({length:16},(_,i)=>String(i+5));
  if(current&&current!=="0"&&!rates.includes(current))rates.push(current);
  return <section className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
    <h2 className="font-display text-lg font-bold">Commission si la centrale attribue cette course</h2>
    <p className="text-sm text-muted">C’est toi qui choisis pour cette course. Sans choix, l’administration ne peut pas la proposer à un collègue. Les frais habituels restent distincts de ta commission.</p>
    {choice.locked?<p className="rounded-xl bg-sunken p-3 text-sm">Choix verrouillé : {current===""?"aucun choix enregistré":current==="0"?"sans commission":current+" %"}</p>:
      <form action={action} className="grid gap-3">
        <label htmlFor="dispatch-commission" className="text-sm font-semibold">Ma commission</label>
        <select id="dispatch-commission" name="commission" defaultValue={current} required className="min-h-12 rounded-xl border border-line bg-surface px-3 text-base">
          <option value="">Choisir pour cette course</option><option value="0">Sans commission (0 %)</option>
          {rates.sort((a,b)=>Number(a)-Number(b)).map(r=><option key={r} value={r}>{r} %</option>)}
        </select>
        <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Enregistrer mon choix</SubmitButton>
      </form>}
    <p className="text-xs text-muted">Le montant sera recalculé avant l’offre. Il ne s’agit pas d’un paiement.</p>
  </section>;
}
