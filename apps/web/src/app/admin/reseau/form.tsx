"use client";
import { useActionState } from "react";
import { Field,FormMessage,SubmitButton,keepInput } from "@/components/form";
import {NETWORK_KINDS} from "@/lib/admin-network-kinds";
import {addNetworkContact,archiveNetworkContact,editNetworkContact,prepareNetworkDriverInvite} from "./actions";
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

type Editable={id:string;revision:string;name:string;city:string;contact_name:string|null;email:string|null;phone:string|null;notes:string|null};
export function NetworkEditForm({record:r}:{record:Editable}){
 const [state,action]=useActionState(editNetworkContact.bind(null,r.id,r.revision),null);
 return <details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold">Modifier les coordonnées</summary>
 <form {...keepInput} action={action} className="grid gap-3 pt-2">
 {([{label:"Nom / société",name:"name",value:r.name,min:2,max:120,required:true},{label:"Ville",name:"city",value:r.city,min:2,max:100,required:true},{label:"Contact",name:"contact",value:r.contact_name,max:120},{label:"E-mail",name:"email",value:r.email,max:254,type:"email"},{label:"Téléphone",name:"phone",value:r.phone,max:30,type:"tel"}]).map(f=><label key={f.name} className="grid gap-1 text-sm font-medium">{f.label}<input name={f.name} type={f.type??"text"} defaultValue={f.value??""} required={f.required} minLength={f.min} maxLength={f.max} className="min-h-12 rounded-xl border border-line bg-surface px-3"/></label>)}
 <label className="grid gap-1 text-sm font-medium">Notes internes<textarea name="notes" defaultValue={r.notes??""} maxLength={1000} rows={3} className="rounded-xl border border-line bg-surface p-3"/></label>
 <p className="text-sm text-muted">Changer l’adresse d’une fiche chauffeur coupe le lien nominatif non utilisé. Un compte déjà créé reste indépendant.</p>
 <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Enregistrer</SubmitButton></form></details>;
}
export function PrepareDriverInvitation({id}:{id:string}){
 const [state,action]=useActionState(prepareNetworkDriverInvite.bind(null,id),null);
 return <form action={action} className="grid gap-2 rounded-xl border border-line p-3">
 <p className="text-sm text-muted">Lien limité à cette adresse e-mail, une place, valable 14 jours. Aucun envoi automatique ni autorisation de prendre des courses.</p>
 <FormMessage state={state}/><SubmitButton pending="Préparation…">Préparer le lien nominatif</SubmitButton>
 </form>;
}
