"use client";
import {useActionState,useRef,useState} from "react";
import type {LinkStatus} from "@/lib/client-links";
import {FormMessage,SubmitButton} from "@/components/form";
import {inviteClientAction,revokeClientLinkAction} from "./link-actions";
export function ClientLinkPanel({clientId,status,hasEmail,hasPhone,phoneEnabled=false}:{clientId:string;status:LinkStatus;hasEmail:boolean;hasPhone:boolean;phoneEnabled?:boolean}){
 const [state,action]=useActionState(inviteClientAction.bind(null,clientId),null);
 const [revoke,revokeAction]=useActionState(revokeClientLinkAction.bind(null,clientId),null);
 const [notice,setNotice]=useState("");const linkInput=useRef<HTMLInputElement>(null);
 const phoneAvailable=hasPhone&&phoneEnabled;
 async function copy(){
  if(!state?.link)return;
  try{await navigator.clipboard.writeText(state.link);setNotice("Lien copié. Envoie-le à ce client uniquement.");}
  catch{linkInput.current?.focus();linkInput.current?.select();setNotice("Sélectionne et copie le lien affiché.");}
 }
 async function share(){
  if(!state?.link)return;
  if(typeof navigator.share!=="function"){await copy();return;}
  try{await navigator.share({title:"Invitation Relais VTC",text:"Créez votre compte passager Relais VTC pour retrouver votre chauffeur et vos trajets.",url:state.link});setNotice("Partage ouvert sur ton appareil.");}
  catch{setNotice("Tu peux copier le lien et l’envoyer depuis la messagerie de ton choix.");}
 }
 return <section className="grid min-w-0 grid-cols-1 gap-3 rounded-3xl border border-line bg-raised p-5">
  <h2 className="font-display text-xl font-bold">Compte passager rattaché</h2>
  {status==="linked"?<p className="rounded-xl bg-brand-soft p-3 text-sm font-bold text-brand">Compte vérifié et rattaché.</p>:
   status==="no_email"||status==="no_contact"?<p className="text-sm text-muted">Ajoute une adresse e-mail ou un téléphone valide à la fiche avant de créer une invitation.</p>:<>
   <p className="text-sm text-muted">{status==="invited"?"Une invitation est en cours. Un nouveau lien annule le précédent.":"Le client reçoit un lien personnel qui ouvre son inscription et conserve le rattachement à ton compte."} L’invitation expire après 24 h. Aucun message automatique.</p>
   {hasEmail||phoneAvailable?<form action={action} className="grid min-w-0 gap-3">
    <fieldset className="grid gap-2"><legend className="text-sm font-semibold">Le client vérifie son identité par :</legend>
     {hasEmail&&<label className="flex items-center gap-2 text-sm"><input type="radio" name="kind" value="email" required defaultChecked className="size-4 accent-brand"/>E-mail</label>}
     {phoneAvailable&&<label className="flex items-center gap-2 text-sm"><input type="radio" name="kind" value="phone" required defaultChecked={!hasEmail} className="size-4 accent-brand"/>Téléphone (SMS)</label>}
    </fieldset><FormMessage state={state}/><SubmitButton pending="Création…">{status==="invited"?"Renouveler le lien":"Créer un lien d’invitation"}</SubmitButton>
   </form>:<p className="rounded-xl bg-accent-soft p-3 text-sm">Ajoute un e-mail valide pour créer un lien pendant le pilote.</p>}
   {hasPhone&&!phoneEnabled&&<p className="text-xs text-muted">La vérification SMS sera disponible après activation du fournisseur du pilote.</p>}
   {status==="invited"&&state?.link&&<div className="grid min-w-0 grid-cols-1 gap-3 rounded-2xl bg-sunken p-4">
    <label htmlFor="invite-link" className="text-sm font-semibold">Lien personnel à transmettre</label>
    <input id="invite-link" ref={linkInput} readOnly value={state.link} onFocus={e=>e.currentTarget.select()} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-sm"/>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><button type="button" onClick={copy} className="min-h-12 rounded-xl border border-brand px-3 font-semibold text-brand">Copier le lien</button><button type="button" onClick={share} className="min-h-12 rounded-xl bg-brand px-3 font-bold text-brand-ink">Partager le lien</button></div>
    {notice&&<p role="status" className="text-xs text-muted">{notice}</p>}
    <p className="text-xs text-muted">Le lien ouvre la création du compte passager. Après vérification du contact, le client confirme le rattachement et peut installer l’application.</p>
    {state.code&&<details><summary className="min-h-10 cursor-pointer content-center text-xs font-semibold text-muted">Afficher le code de secours</summary><input aria-label="Code de secours" readOnly value={state.code} className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 font-mono text-xs"/></details>}
   </div>}
  </>}
  {(status==="linked"||status==="invited")&&<form action={revokeAction} className="grid gap-2 border-t border-line pt-3">
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" value="yes" required className="mt-1 size-4 accent-brand"/>Confirmer la révocation. Les courses et factures restent dans le dossier.</label>
   <FormMessage state={revoke}/><SubmitButton pending="Révocation…">Révoquer le rattachement ou le lien</SubmitButton>
  </form>}
 </section>;
}
