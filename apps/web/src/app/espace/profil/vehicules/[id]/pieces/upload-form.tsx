"use client";
import {useActionState,useId} from "react";import {FormMessage,SubmitButton} from "@/components/form";import {uploadVehicleDocAction} from "./actions";
export function VehicleDocUpload({vehicle,kind,label}:{vehicle:string;kind:string;label:string}){
 const [state,action]=useActionState(uploadVehicleDocAction.bind(null,vehicle,kind),null),id=useId();
 return <form action={action} className="grid min-w-0 gap-3 p-3 sm:p-4">
  <label htmlFor={id+"file"} className="grid min-w-0 gap-1 text-sm font-semibold text-muted">{label} · PDF ou photo (4 Mo max)<input id={id+"file"} name="file" type="file" accept="application/pdf,image/jpeg,image/png" required className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-2 py-2 text-sm"/></label>
  <label htmlFor={id+"date"} className="grid gap-1 text-sm font-semibold text-muted">Fin de validité (facultative)<input id={id+"date"} name="expiresOn" type="date" min="2000-01-01" max="2100-12-31" className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-base"/></label>
  <FormMessage state={state}/><SubmitButton pending="Envoi privé…">Déposer le justificatif</SubmitButton>
 </form>;
}
