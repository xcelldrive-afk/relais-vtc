"use client";
import {useActionState,useId,useState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import type {InventoryVehicle,VehicleDates} from "@/lib/drivers/vehicle-inventory";
import {addVehicleAction,saveDatesAction} from "./actions";
const control="min-h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-base text-ink focus:border-brand focus:ring-2 focus:ring-brand-soft";
export function AddVehicleForm({categories}:{categories:[string,string][]}){
 const [state,action]=useActionState(addVehicleAction,null);const id=useId();
 return <form action={action} className="grid gap-3 p-4 sm:p-5">
  <p className="text-sm text-muted">La nouvelle fiche reste privée et non active pour les réservations. Tu pourras préparer ses échéances avant son intégration aux courses.</p>
  <div className="grid gap-3 sm:grid-cols-2">{[["make","Marque","Tesla"],["model","Modèle","Model Y"],["plate","Immatriculation","AB-123-CD"]].map(([name,label,placeholder])=><label key={name} htmlFor={id+name} className="grid min-w-0 gap-1 text-sm font-semibold">{label}<input id={id+name} name={name} placeholder={placeholder} required maxLength={name==="plate"?15:60} className={control}/></label>)}
   <label className="grid min-w-0 gap-1 text-sm font-semibold">Catégorie<select name="category" className={control}>{categories.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
   <label className="grid min-w-0 gap-1 text-sm font-semibold">Places passager<input type="number" name="seats" inputMode="numeric" min={1} max={8} required defaultValue={4} className={control}/></label>
   <label className="grid min-w-0 gap-1 text-sm font-semibold">Valises standard (facultatif)<input type="number" name="luggage" inputMode="numeric" min={0} max={12} placeholder="Inconnu" className={control}/></label>
  </div><FormMessage state={state}/><SubmitButton pending="Ajout…">Ajouter à mon inventaire</SubmitButton>
 </form>;
}
export function VehicleDatesForm({vehicle,fields}:{vehicle:InventoryVehicle;fields:[keyof VehicleDates,string][]}){
 const [state,action]=useActionState(saveDatesAction,null);const [dates,setDates]=useState<VehicleDates>({insurance:vehicle.insurance,inspection:vehicle.inspection,maintenance:vehicle.maintenance});const id=useId();
 return <form action={action} className="grid gap-3 border-t border-line pt-4">
  <input type="hidden" name="vehicle" value={vehicle.id}/><input type="hidden" name="revision" value={vehicle.revision}/>
  <div className="grid gap-3 sm:grid-cols-3">{fields.map(([name,label])=><label key={name} htmlFor={id+name} className="grid min-w-0 gap-1 text-xs font-semibold text-muted">{label}<input id={id+name} type="date" name={name} min="2000-01-01" max="2100-12-31" value={dates[name]??""} onChange={e=>setDates(d=>({...d,[name]:e.target.value||null}))} className={control}/></label>)}</div>
  <p className="text-xs text-muted">Laisse une date vide si elle n’est pas connue. Ce carnet ne remplace pas un justificatif vérifié.</p>
  <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Enregistrer les échéances</SubmitButton>
 </form>;
}
