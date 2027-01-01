"use client";
import { useActionState } from "react";
import { Field,FormMessage,SubmitButton,keepInput } from "@/components/form";
import {NETWORK_KINDS} from "@/lib/admin-network-kinds";
import {addNetworkContact,archiveNetworkContact} from "./actions";
export function NetworkAddForm(){
 const [state,action]=useActionState(addNetworkContact,null);
 return <form {...keepInput} action={action} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
 <label className="grid gap-1 text-sm font-medium">Type de professionnel<select name="kind" required className="min-h-12 rounded-xl border border-line bg-surface px-3">{Object.entries(NETWORK_KINDS).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
 <Field label="Nom / société" name="name" required minLength={2} maxLength={120} autoComplete="organization"/>
 <Field label="Ville" name="city" required minLength={2} maxLength={100} autoComplete="address-level2"/>
 <Field label="Contact (facultatif)" name="contact" maxLength={120} autoComplete="name"/>
 <Field label="E-mail professionnel (facultatif)" name="email" type="email" maxLength={254}/>
 <Field label="Téléphone professionnel (facultatif)" name="phone" type="tel" maxLength={30}/>
 <label className="grid gap-1 text-sm font-medium">Notes internes (facultatif)<textarea name="notes" rows={3} maxLength={1000} className="rounded-xl border border-line bg-surface p-3"/></label>
 <p className="text-sm text-muted">Une fiche privée uniquement. Aucun compte actif, aucune commission, aucun message automatique.</p>
 <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Ajouter la fiche</SubmitButton>
 </form>;
}
export function ArchiveContact({id,archived}:{id:string;archived:boolean}){
 const [state,action]=useActionState(archiveNetworkContact.bind(null,id,!archived),null);
 return <form action={action} className="grid gap-2"><FormMessage state={state}/><SubmitButton pending="Enregistrement…">{archived?"Restaurer en brouillon":"Archiver la fiche"}</SubmitButton></form>;
}
