"use client";
import {useActionState} from "react";
import {Field,FormMessage,SubmitButton} from "@/components/form";
import type {AuthSpace} from "@/lib/auth-space";
import {requestEmailLogin,verifyEmailLogin,confirmEmailSession} from "./actions";
export function EmailLoginForm({space,magicEnabled}:{space:AuthSpace|null;magicEnabled:boolean}){
 const [request,send]=useActionState(requestEmailLogin,null);
 const [verified,verify]=useActionState(verifyEmailLogin,null);
 const [confirmed,confirm]=useActionState(confirmEmailSession,null);
 // Le code accepté est consommé : une nouvelle requête vérifie uniquement la session.
 // Le bouton affiche l’adresse de la tentative acceptée, pas le champ d’une demande plus récente.
 if(verified?.confirmationPending&&verified.email)return <form action={confirm} className="grid gap-3 rounded-2xl bg-brand-soft p-4">
  {space&&<input type="hidden" name="espace" value={space}/>}
  <input type="hidden" name="email" value={verified.email}/>
  <p className="break-all text-sm font-semibold">Session pour {verified.email}</p>
  <FormMessage state={verified}/>
  <FormMessage state={confirmed}/>
  <SubmitButton pending="Vérification de la session…">Vérifier ma session</SubmitButton>
  <p className="text-sm text-muted">Si la session reste indisponible, revenez à la connexion pour demander un nouveau code.</p>
 </form>;
 return <div className="grid gap-4">
  <form action={send} className="grid min-w-0 gap-4">
   {space&&<input type="hidden" name="espace" value={space}/>}
   <Field label="Adresse e-mail" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={request?.email}/>
   {magicEnabled?<fieldset className="grid gap-2"><legend className="mb-2 text-sm font-semibold text-muted">Choisir votre méthode</legend>
    <label className="flex items-start gap-3 rounded-xl border border-hairline bg-brand-soft p-3"><input type="radio" name="method" value="link" defaultChecked className="mt-1 size-4 shrink-0"/><span><strong className="block text-brand">Lien magique</strong><span className="text-sm text-muted">Un lien temporaire pour vous connecter en un clic.</span></span></label>
    <label className="flex items-start gap-3 rounded-xl border border-hairline bg-raised p-3"><input type="radio" name="method" value="code" className="mt-1 size-4 shrink-0"/><span><strong className="block">Code par e-mail</strong><span className="text-sm text-muted">Saisissez le code temporaire reçu dans votre boîte mail.</span></span></label>
   </fieldset>:<><input type="hidden" name="method" value="code"/><p className="rounded-xl bg-brand-soft p-3 text-sm text-muted">Un code temporaire sera envoyé à votre adresse e-mail.</p></>}
   <SubmitButton pending="Demande en cours…">{magicEnabled?"Recevoir mon accès par e-mail":"Recevoir un code"}</SubmitButton>
   <FormMessage state={request}/>
  </form>
  {request?.method==="code"&&request.email&&<form action={verify} className="grid gap-3 rounded-2xl bg-brand-soft p-4">
   {space&&<input type="hidden" name="espace" value={space}/>}<input type="hidden" name="email" value={request.email}/>
   <p className="break-all text-sm font-semibold">Code pour {request.email}</p>
   <Field label="Code à six chiffres" name="code" inputMode="numeric" autoComplete="one-time-code" minLength={6} maxLength={6} required/>
   <FormMessage state={verified}/><SubmitButton pending="Vérification…">Me connecter</SubmitButton>
  </form>}
 </div>;
}
