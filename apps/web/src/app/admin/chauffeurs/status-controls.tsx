"use client";

import {useState} from "react";
import {useFormStatus} from "react-dom";

type Choice={status:"pending"|"verified"|"suspended";label:string;primary?:boolean};
const explanation:Record<Choice["status"],string>={
  verified:"Le chauffeur sera validé et pourra accéder aux fonctionnalités réservées aux comptes vérifiés.",
  suspended:"Le chauffeur sera suspendu et ne verra plus les offres. Il recevra une notification.",
  pending:"Le chauffeur repassera en attente de vérification."
};

/** Choisir une décision ne l'envoie pas : une seconde action explicite est requise. */
export function DriverStatusControls({company,options}:{company:string;options:Choice[]}){
  const [choice,setChoice]=useState<Choice["status"]|null>(null);
  const {pending}=useFormStatus();
  const selected=options.find(option=>option.status===choice);
  return <div className="grid gap-3">
    <div role="group" aria-label={`Décision concernant ${company}`} className="flex flex-wrap gap-2">
      {options.map(option=><button key={option.status} type="button" aria-pressed={choice===option.status} aria-label={`${option.label} : ${company}`} disabled={pending}
        onClick={()=>setChoice(option.status)}
        className={`min-h-12 rounded-xl border px-4 text-sm font-semibold motion-safe:transition-colors disabled:opacity-50 ${choice===option.status?"border-brand bg-brand-soft text-brand":"border-line bg-surface text-ink"}`}>{option.label}</button>)}
    </div>
    <div className={`grid gap-3 rounded-xl border p-3 ${selected?.status==="suspended"?"border-accent bg-accent-soft":"border-line bg-surface"}`}>
      <p className="text-sm text-muted" role="status">{selected?explanation[selected.status]:"Choisis une décision, puis confirme-la. Aucune modification n’est faite à ce stade."}</p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" name="status" value={selected?.status??""} disabled={!selected||pending} className="min-h-12 rounded-xl bg-brand px-4 text-sm font-semibold text-brand-ink disabled:opacity-50">{pending?"Enregistrement…":selected?`Confirmer : ${selected.label.toLowerCase()}`:"Confirmer la décision"}</button>
        <button type="button" disabled={!selected||pending} onClick={()=>setChoice(null)} className="min-h-12 rounded-xl border border-line bg-raised px-4 text-sm font-semibold disabled:opacity-50">Annuler</button>
      </div>
    </div>
  </div>;
}
