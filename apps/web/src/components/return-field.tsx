"use client";

import { useId } from "react";
import { btn } from "@/components/ui";
import { bookingLocalToUtc } from "@/lib/booking-local-time";

/** Ajouter le retour. `null` : trajet simple ; "" : retour voulu, heure à donner. */
export function ReturnField({ value, pickupAt, min, disabled, onChange, autoFocus }: { value: string | null; pickupAt: string; min: string; disabled?: boolean; onChange: (v: string | null) => void; autoFocus?: boolean }) {
  const id = useId();
  if (value === null) return <button type="button" disabled={disabled} onClick={() => onChange("")} className={`${btn.quiet} -my-2 justify-self-start`}>Ajouter le retour</button>;
  const back=bookingLocalToUtc(value),out=bookingLocalToUtc(pickupAt);
  const invalid=!!value&&!back,early=!!back&&!!out&&back.getTime()<=out.getTime();
  return (
    <div className="grid min-w-0 gap-1.5">
      <div className="flex items-end justify-between gap-3"><label htmlFor={id} className="text-sm font-medium text-muted">Date et heure du retour</label><button type="button" disabled={disabled} onClick={() => onChange(null)} className="-my-2 min-h-11 text-sm font-medium text-brand underline underline-offset-4">Retirer le retour</button></div>
      <input id={id} type="datetime-local" autoFocus={autoFocus} value={value} min={pickupAt || min} disabled={disabled} aria-invalid={invalid || early || undefined} aria-describedby={`${id}-aide`} onChange={(e) => onChange(e.target.value)} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base" />
      <span id={`${id}-aide`} className={`text-xs ${early || invalid ? "font-medium text-ink" : "text-muted"}`}>{invalid ? "Cette date ou heure n’existe pas à Paris. Choisissez une autre heure." : early ? "Le retour doit partir après l’aller." : "Même trajet dans l’autre sens, avec les mêmes passagers."}</span>
    </div>
  );
}
export function returnReady(value:string|null,pickupAt:string):boolean{
 if(value===null)return true;
 const out=bookingLocalToUtc(pickupAt),back=bookingLocalToUtc(value);
 return !!out&&!!back&&back.getTime()>out.getTime();
}
