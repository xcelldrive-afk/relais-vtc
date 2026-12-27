"use client";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import {fleetAction} from "./actions";
const control="min-h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-base text-ink focus:border-brand focus:ring-2 focus:ring-brand-soft";
export function FleetForm({kind,values={},label,confirmation}:{kind:string;values?:Record<string,string>;label:string;confirmation?:string}){
 const [state,action]=useActionState(fleetAction,null);
 return <form action={action} className="grid min-w-0 gap-3">
  <input type="hidden" name="kind" value={kind}/>{Object.entries(values).map(([k,v])=><input key={k} type="hidden" name={k} value={v}/>)}
  {kind==="create"&&<label className="grid gap-1 text-sm font-semibold">Nom de l’équipe<input name="name" required maxLength={80} placeholder="Mon équipe de chauffeurs" className={control}/></label>}
  {kind==="invite"&&<label className="grid gap-1 text-sm font-semibold">Référence du chauffeur<input name="reference" required maxLength={36} autoComplete="off" spellCheck={false} className={control} placeholder="Référence privée communiquée"/></label>}
  {confirmation&&<label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" required name="confirm" value="yes" className="size-5 shrink-0 accent-brand"/><span>{confirmation}</span></label>}
  <FormMessage state={state}/><SubmitButton pending="Enregistrement…">{label}</SubmitButton>
 </form>;
}
