"use client";
import {useActionState,useId,useState} from "react";
import {FormMessage,keepInput,SubmitButton} from "@/components/form";
import type {InventoryVehicle,VehicleDates} from "@/lib/drivers/vehicle-inventory";
import {btn} from "@/components/ui";
import type {FormState} from "@/lib/form-state";
import {addVehicleAction,saveDatesAction,saveVehicleCardAction,setRideVehicleAction} from "./actions";
const control="min-h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-base text-ink focus:border-brand focus:ring-2 focus:ring-brand-soft";
type Card={make:string;model:string;plate:string;category:string;seats:string;luggage:string};
/** Champs contrôlés : après une erreur, ce que le chauffeur a tapé reste à l'écran. */
function CardFields({card,set,categories}:{card:Card;set:(c:Card)=>void;categories:[string,string][]}){
 const id=useId(),on=(name:keyof Card)=>({id:id+name,name,value:card[name],onChange:(e:{target:{value:string}})=>set({...card,[name]:e.target.value}),className:control});
 const label="grid min-w-0 gap-1 text-sm font-semibold";
 return <div className="grid gap-3 sm:grid-cols-2">
  <label htmlFor={id+"make"} className={label}>Marque<input {...on("make")} placeholder="Tesla" required maxLength={60}/></label>
  <label htmlFor={id+"model"} className={label}>Modèle<input {...on("model")} placeholder="Model Y" required maxLength={60}/></label>
  <label htmlFor={id+"plate"} className={label}>Immatriculation<input {...on("plate")} placeholder="AB-123-CD" autoCapitalize="characters" required maxLength={15}/></label>
  <label htmlFor={id+"category"} className={label}>Catégorie<select {...on("category")}>{categories.map(([v,text])=><option key={v} value={v}>{text}</option>)}</select></label>
  <label htmlFor={id+"seats"} className={label}>Places passager<input {...on("seats")} type="number" inputMode="numeric" min={1} max={8} required/></label>
  <label htmlFor={id+"luggage"} className={label}>Valises standard (facultatif)<input {...on("luggage")} type="number" inputMode="numeric" min={0} max={12} placeholder="Inconnu"/></label>
 </div>;
}
const empty:Card={make:"",model:"",plate:"",category:"berline",seats:"4",luggage:""};
export function AddVehicleForm({categories,first}:{categories:[string,string][];first:boolean}){
 const [card,setCard]=useState(empty);const [rides,setRides]=useState(first);
 const [state,action]=useActionState(async(previous:FormState,form:FormData)=>{const r=await addVehicleAction(previous,form);if(r?.info){setCard(empty);setRides(false);}return r;},null);
 return <form {...keepInput} action={action} className="grid gap-3 p-4 sm:p-5">
  <CardFields card={card} set={setCard} categories={categories}/>
  <label className="flex min-h-11 items-start gap-3 py-1"><input type="checkbox" name="rides" value="oui" checked={rides} onChange={e=>setRides(e.target.checked)} className="mt-0.5 size-5 accent-brand"/><span>C’est le véhicule de mes courses<span className="block text-sm text-muted">Tes clients voient sa marque, son modèle et ses places. Sinon, il reste en réserve, visible par toi seul.</span></span></label>
  <FormMessage state={state}/><SubmitButton pending="Ajout…">Ajouter ce véhicule</SubmitButton>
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
/** Reste affiché une fois le véhicule choisi : son message annonce les courses à venir trop grandes. */
export function RideVehicleForm({vehicle,active}:{vehicle:string;active:boolean}){
 const [state,action,pending]=useActionState(setRideVehicleAction.bind(null,vehicle),null);
 if(active&&!state)return null;
 return <form action={action} className="grid gap-2">{!active&&<button type="submit" disabled={pending} className={btn.secondary}>Utiliser pour mes courses</button>}<FormMessage state={state}/></form>;
}
export function VehicleCardForm({vehicle,categories}:{vehicle:InventoryVehicle;categories:[string,string][]}){
 const [state,action]=useActionState(saveVehicleCardAction.bind(null,vehicle.id),null);
 const [card,setCard]=useState<Card>({make:vehicle.make,model:vehicle.model,plate:vehicle.plate??"",category:vehicle.category,seats:String(vehicle.seats),luggage:vehicle.luggage===null?"":String(vehicle.luggage)});
 return <form {...keepInput} action={action} className="grid gap-3 border-t border-line pt-4">
  <CardFields card={card} set={setCard} categories={categories}/>
  <p className="text-sm text-muted">Les valises se comptent avec toutes les places occupées. Changer la marque, le modèle ou l’immatriculation retire le véhicule de ta flotte et demande un nouveau contrôle des pièces.</p>
  <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton>
 </form>;
}
