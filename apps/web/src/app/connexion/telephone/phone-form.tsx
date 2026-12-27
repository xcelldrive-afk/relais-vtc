"use client";
import { useActionState } from "react";
import { Field,FormMessage,SubmitButton } from "@/components/form";
import { requestPhoneOtp,verifyPhoneOtp,type PhoneMode } from "./actions";
export function PhoneForm({mode}:{mode:PhoneMode}){
  const [send,sendAction]=useActionState(requestPhoneOtp.bind(null,mode),null);
  const [verify,verifyAction]=useActionState(verifyPhoneOtp.bind(null,mode),null);
  return <div className="grid gap-5">
    <form action={sendAction} className="grid gap-3">
      <Field label="Numéro de téléphone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={32} hint="France ou numéro international avec indicatif."/>
      <FormMessage state={send}/>
      <SubmitButton pending="Demande…">Recevoir un code SMS</SubmitButton>
    </form>
    {send?.phone&&<form action={verifyAction} className="grid gap-3 rounded-2xl bg-sunken p-4">
      <input type="hidden" name="phone" value={send.phone}/>
      <Field label="Code reçu par SMS" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required/>
      <FormMessage state={verify}/><SubmitButton pending="Vérification…">{mode==="attach"?"Associer mon numéro":"Accéder à mon espace client"}</SubmitButton>
      <p className="text-xs text-muted">Pour un autre numéro, demande un nouveau code ci-dessus.</p>
    </form>}
  </div>;
}
