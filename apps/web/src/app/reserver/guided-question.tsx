"use client";

import { useState } from "react";
import { answerDialogue, SEAT_KEYS, toParisLocal, type DialogueField, type ReservationDialogue, type SeatNeeds } from "@relais/shared";
import { btn } from "@/components/ui";

const QUESTIONS: Record<DialogueField,string> = {
  pickupAddress:"Où souhaitez-vous être pris en charge ?",dropoffAddress:"Quelle est votre destination ?",
  pickupAt:"À quelle date et heure souhaitez-vous partir ?",passengers:"Combien de passagers, enfants compris ?",
  luggage:"Combien de bagages transportez-vous ?",seats:"Avez-vous besoin de sièges pour enfants ?"
};
const LABELS={baby_seat:"Siège bébé",child_seat:"Siège enfant (auto)",booster:"Rehausseur"};
const inputClass="min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base";
export function GuidedQuestion({state,field,onAnswer}:{state:ReservationDialogue;field:DialogueField;onAnswer:(s:ReservationDialogue)=>void}) {
  const [value,setValue]=useState(field==="pickupAt"?state.draft.pickupAt??"":"");
  const [seats,setSeats]=useState<SeatNeeds>(()=>({baby_seat:state.draft.options.baby_seat??0,child_seat:state.draft.options.child_seat??0,booster:state.draft.options.booster??0}));
  const [error,setError]=useState("");
  const isCount=field==="passengers"||field==="luggage";
  const isAddress=field==="pickupAddress"||field==="dropoffAddress";
  function answer() {
    const v=field==="seats"?seats:isCount?value.trim()===""?null:Number(value):value;
    const result=answerDialogue(state,field,v,new Date());
    if(result.ok)onAnswer(result.state);else setError(result.error);
  }
  return <section className="grid gap-3 rounded-xl bg-sunken p-4">
    <p className="text-xs font-semibold text-brand">Assistant · Votre demande</p>
    <h3 className="font-display text-lg font-semibold">{QUESTIONS[field]}</h3>
    {field==="pickupAt"&&<label className="grid gap-1 text-sm font-medium">Date et heure (heure de Paris)<input type="datetime-local" value={value} min={toParisLocal(new Date(Date.now()+65*60_000))} onChange={e=>setValue(e.target.value)} className={inputClass}/></label>}
    {isAddress&&<label className="grid gap-1 text-sm font-medium">Adresse ou lieu<input value={value} maxLength={160} onChange={e=>setValue(e.target.value)} className={inputClass} placeholder={field==="pickupAddress"?"Ex. Gare de Nantes":"Ex. 10 rue de Paris, Rezé"}/></label>}
    {isCount&&<label className="grid gap-1 text-sm font-medium">{field==="passengers"?"Nombre total":"Nombre de bagages (0 si aucun)"}<input type="number" inputMode="numeric" min={field==="passengers"?1:0} max={field==="passengers"?8:10} step={1} value={value} className={inputClass} onChange={e=>setValue(e.target.value)}/></label>}
    {field==="seats"&&<div className="grid gap-2">
      <p className="text-xs text-muted">Confirmez les quantités, même si vous n’en avez pas besoin. La disponibilité sera vérifiée avec le chauffeur.</p>
      {SEAT_KEYS.map(k=><label key={k} className="flex items-center justify-between gap-3 text-sm font-medium">{LABELS[k]}<input aria-label={LABELS[k]} type="number" inputMode="numeric" min={0} max={Math.min(state.draft.passengers??8,8)} value={Number.isNaN(seats[k])?"":seats[k]} onChange={e=>setSeats(v=>({...v,[k]:e.target.value===""?NaN:Number(e.target.value)}))} className="min-h-12 w-20 rounded-xl border border-line bg-raised px-2 text-base" /></label>)}
      <button type="button" className={btn.quiet} onClick={()=>setSeats({baby_seat:0,child_seat:0,booster:0})}>Aucun siège nécessaire</button>
    </div>}
    {error&&<p role="alert" className="text-sm font-semibold text-ink">{error}</p>}
    <button type="button" onClick={answer} className={btn.primary}>{field==="pickupAt"?"Confirmer la date":"Continuer"}</button>
  </section>;
}
