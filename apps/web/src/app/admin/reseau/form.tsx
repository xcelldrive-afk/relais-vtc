"use client";
import { RIDE_PLATFORMS,type RidePlatform } from "@relais/shared";
import { OPERATOR_STAGES,type OperatorStage } from "@/lib/admin-network-operator";
import { useActionState } from "react";
import { Field,FormMessage,SubmitButton,keepInput } from "@/components/form";
import {PARTNER_KINDS} from "@/lib/partner-kinds";
import {NETWORK_KINDS} from "@/lib/admin-network-kinds";
import {addNetworkContact,archiveNetworkContact,editNetworkContact,prepareNetworkDriverInvite,activateNetworkAssistance,linkNetworkAssistance,createNetworkReferrer,linkNetworkReferrer,setNetworkOperator,setNetworkDriver,setNetworkBusiness} from "./actions";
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

type AssistanceChoice={id:string;name:string;active:boolean};
export function NetworkAssistanceForm({id,revision,companies}:{id:string;revision:string;companies:AssistanceChoice[]}){
 const [created,create]=useActionState(activateNetworkAssistance.bind(null,id,revision),null);
 const [linked,link]=useActionState(linkNetworkAssistance.bind(null,id,revision),null);
 return <details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold">Intégrer à l’exploitation assistance</summary>
 <div className="grid gap-4 pt-3">
 <form {...keepInput} action={create} className="grid gap-3">
 <h3 className="font-semibold">Créer un nouvel assisteur</h3>
 <label className="grid gap-1 text-sm font-medium">Délai de paiement convenu (jours)<input name="days" type="number" min={0} max={180} step={1} required className="min-h-12 rounded-xl border border-line bg-surface px-3"/></label>
 <label className="grid gap-1 text-sm font-medium">Marge XCELL convenue (%)<input name="margin" type="number" min={5} max={20} step="0.01" required className="min-h-12 rounded-xl border border-line bg-surface px-3"/></label>
 <label className="grid gap-1 text-sm font-medium">Frais acceptés (facultatif)<input name="fees" maxLength={300} className="min-h-12 rounded-xl border border-line bg-surface px-3"/></label>
 <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required className="mt-1"/>J’ai vérifié ces conditions et souhaite rendre l’assisteur disponible pour la saisie manuelle de missions.</label>
 <p className="text-sm text-muted">Aucune mission, aucun compte externe et aucun envoi ne sont créés. Les notes privées restent dans le répertoire.</p>
 <FormMessage state={created}/><SubmitButton pending="Création…">Créer et rattacher</SubmitButton></form>
 {companies.length>0&&<form {...keepInput} action={link} className="grid gap-3 border-t border-line pt-4">
 <h3 className="font-semibold">Rattacher un assisteur déjà enregistré</h3>
 <label className="grid gap-1 text-sm font-medium">Société existante<select name="company" required defaultValue="" className="min-h-12 rounded-xl border border-line bg-surface px-3"><option value="" disabled>Choisir une société</option>{companies.map(c=><option key={c.id} value={c.id}>{c.name}{c.active?" (active)":" (inactive)"}</option>)}</select></label>
 <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required className="mt-1"/>Je confirme cette correspondance sans modifier ses conditions ni son état.</label>
 <FormMessage state={linked}/><SubmitButton pending="Rattachement…">Rattacher la société</SubmitButton></form>}
 </div></details>;
}

type ReferrerChoice={partner_id:string;partner_name:string;driver_id:string;driver_name:string;active:boolean;commission_bp:number};
type OwnerChoice={id:string;company_name:string;city:string|null};
export function NetworkReferrerForm({id,revision,drivers,partners}:{id:string;revision:string;drivers:OwnerChoice[];partners:ReferrerChoice[]}){
 const [created,create]=useActionState(createNetworkReferrer.bind(null,id,revision),null);
 const [linked,link]=useActionState(linkNetworkReferrer.bind(null,id,revision),null);
 return <details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold">Rattacher à un chauffeur vérifié</summary>
 <div className="grid gap-4 pt-3">
 {drivers.length===0?<p className="text-sm text-muted">Aucun chauffeur vérifié disponible.</p>:<form {...keepInput} action={create} className="grid gap-3">
 <h3 className="font-semibold">Préparer un nouvel apporteur</h3>
 <label className="grid gap-1 text-sm font-medium">Chauffeur propriétaire<select name="owner" defaultValue="" required className="min-h-12 rounded-xl border border-line bg-surface px-3"><option value="" disabled>Choisir un chauffeur</option>{drivers.map(d=><option key={d.id} value={d.id}>{d.company_name}{d.city?" · "+d.city:""}</option>)}</select></label>
 <label className="grid gap-1 text-sm font-medium">Type d’apporteur<select name="partnerKind" required className="min-h-12 rounded-xl border border-line bg-surface px-3">{Object.entries(PARTNER_KINDS).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
 <label className="grid gap-1 text-sm font-medium">Commission convenue (%)<input name="commission" type="number" min={5} max={15} step="0.01" required className="min-h-12 rounded-xl border border-line bg-surface px-3"/></label>
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-1"/>Je confirme le chauffeur, le nom professionnel et la commission convenue.</label>
 <p className="text-sm text-muted">Fiche inactive au départ. Le chauffeur choisi reçoit uniquement le nom, le type et la commission ; coordonnées et notes restent privées. Aucun portail ni message automatique.</p>
 <FormMessage state={created}/><SubmitButton pending="Création…">Préparer l’apporteur</SubmitButton></form>}
 {partners.length>0&&<form {...keepInput} action={link} className="grid gap-3 border-t border-line pt-4">
 <h3 className="font-semibold">Rattacher un apporteur existant</h3>
 <label className="grid gap-1 text-sm font-medium">Dossier existant (jusqu’à 500 dossiers)<select name="partner" required defaultValue="" className="min-h-12 rounded-xl border border-line bg-surface px-3"><option value="" disabled>Choisir un apporteur</option>{partners.map(p=><option key={p.partner_id} value={p.driver_id+":"+p.partner_id}>{p.driver_name} · {p.partner_name} · {p.commission_bp/100}% · {p.active?"actif":"inactif"}</option>)}</select></label>
 <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-1"/>Je confirme cette correspondance sans modifier l’état, la commission ni l’accès.</label>
 <FormMessage state={linked}/><SubmitButton pending="Rattachement…">Rattacher l’apporteur</SubmitButton></form>}
 </div></details>;
}

export function NetworkOperatorForm({id,revision,platform,stage}:{id:string;revision:string;platform:RidePlatform|null;stage:OperatorStage}){
 const [state,action]=useActionState(setNetworkOperator.bind(null,id,revision),null);
 return <details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold">Modifier le suivi commercial</summary>
 <form {...keepInput} action={action} className="grid gap-3 pt-3">
 <label className="grid gap-1 text-sm font-medium">Source exacte des courses<select name="platform" defaultValue={platform??""} className="min-h-12 rounded-xl border border-line bg-surface px-3"><option value="">Aucune source associée</option>{RIDE_PLATFORMS.filter(p=>p.id!=="autre").map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
 <label className="grid gap-1 text-sm font-medium">Statut commercial (déclaré)<select name="stage" defaultValue={stage} required className="min-h-12 rounded-xl border border-line bg-surface px-3">{Object.entries(OPERATOR_STAGES).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
 <p className="text-sm text-muted">Un accord confirmé signifie que tu as vérifié l’accord. Ce suivi ne connecte pas le compte, n’autorise pas des courses automatiques et ne modifie aucun tarif, commission ou versement.</p>
 <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required className="mt-1"/>Je confirme la plateforme et le statut renseignés.</label>
 <FormMessage state={state}/><SubmitButton pending="Enregistrement…">Enregistrer le suivi</SubmitButton></form></details>;
}

type DriverChoice={id:string;company_name:string;display_name:string;city:string|null;email:string|null};
export function NetworkDriverForm({id,revision,drivers,email,linked}:{id:string;revision:string;drivers:DriverChoice[];email:string|null;linked:boolean}){
 const [state,action]=useActionState(setNetworkDriver.bind(null,id,revision),null);
 const choices=email?drivers.filter(d=>d.email?.trim().toLowerCase()===email):drivers;
 return <details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold">{linked?"Dissocier le compte de la fiche":"Rattacher un compte chauffeur existant"}</summary>
 {!linked&&choices.length===0?<p className="pt-2 text-sm text-muted">{email?"Aucun compte vérifié disponible avec cette adresse. Vérifie les coordonnées de la fiche et les comptes existants.":"Aucun compte chauffeur vérifié disponible."}</p>:<form {...keepInput} action={action} className="grid gap-3 pt-3">
 <input type="hidden" name="mode" value={linked?"unlink":"link"}/>
 {!linked&&<label className="grid gap-1 text-sm font-medium">Compte vérifié<select name="driver" required defaultValue="" className="min-h-12 rounded-xl border border-line bg-surface px-3"><option value="" disabled>Choisir le compte exact</option>{choices.map(d=><option key={d.id} value={d.id}>{d.company_name} · {d.display_name}{d.city?" · "+d.city:""}{d.email?" · "+d.email:""}</option>)}</select></label>}
 <p className="text-sm text-muted">{linked?"Seul le lien avec le répertoire est retiré. Le compte et son activité restent intacts.":"Le rattachement ne valide ni ne connecte le chauffeur. Les liens d’invitation inutilisés de cette fiche sont révoqués."}</p>
 <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required className="mt-1"/>{linked?"Je confirme la dissociation de la fiche privée.":"Je confirme que cette fiche correspond à ce compte chauffeur précis."}</label>
 <FormMessage state={state}/><SubmitButton pending="Enregistrement…">{linked?"Dissocier":"Rattacher le compte"}</SubmitButton></form>}</details>;
}

type BusinessChoice={org_id:string;org_name:string;siret:string|null;members:number};
export function NetworkBusinessForm({id,revision,companies,linked}:{id:string;revision:string;companies:BusinessChoice[];linked:boolean}){
 const [state,action]=useActionState(setNetworkBusiness.bind(null,id,revision),null);
 return <details className="rounded-xl border border-line p-3"><summary className="min-h-11 cursor-pointer content-center font-semibold">{linked?"Dissocier l’entreprise":"Rattacher une entreprise déjà ouverte"}</summary>
 {!linked&&companies.length===0?<p className="pt-2 text-sm text-muted">Aucune entreprise disponible. Ouvre d’abord son accès via le parcours de vérification des entreprises.</p>:<form {...keepInput} action={action} className="grid gap-3 pt-3">
 <input type="hidden" name="mode" value={linked?"unlink":"link"}/>
 {!linked&&<label className="grid gap-1 text-sm font-medium">Entreprise existante<select name="org" required defaultValue="" className="min-h-12 rounded-xl border border-line bg-surface px-3"><option value="" disabled>Choisir l’entreprise exacte</option>{companies.map(o=><option key={o.org_id} value={o.org_id}>{o.org_name}{o.siret?" · "+o.siret:" · SIRET non renseigné"} · {o.members} accès</option>)}</select></label>}
 <p className="text-sm text-muted">Seul le lien avec le répertoire est modifié. Aucun membre, rôle, accès, voyage ou message n’est créé.</p>
 <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required className="mt-1"/>{linked?"Je confirme la dissociation de la fiche privée.":"Je confirme que cette fiche correspond à cette entreprise précise."}</label>
 <FormMessage state={state}/><SubmitButton pending="Enregistrement…">{linked?"Dissocier":"Rattacher l’entreprise"}</SubmitButton></form>}</details>;
}
