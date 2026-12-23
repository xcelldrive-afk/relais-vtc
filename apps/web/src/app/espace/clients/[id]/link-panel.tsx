"use client";
import { useActionState } from "react";
import type { LinkStatus } from "@/lib/client-links";
import { FormMessage,SubmitButton } from "@/components/form";
import { inviteClientAction,revokeClientLinkAction } from "./link-actions";
export function ClientLinkPanel({clientId,status,hasEmail,hasPhone}:{clientId:string;status:LinkStatus;hasEmail:boolean;hasPhone:boolean}){
  const [state,action]=useActionState(inviteClientAction.bind(null,clientId),null);
  const [revoke,revokeAction]=useActionState(revokeClientLinkAction.bind(null,clientId),null);
  return <section className="grid gap-3 rounded-3xl border border-line bg-raised p-5">
    <h2 className="font-display text-xl font-bold">Compte passager rattaché</h2>
    {status==="linked"?<p className="rounded-xl bg-brand-soft p-3 text-sm font-bold text-brand">Compte vérifié et rattaché.</p>:
      status==="no_email"||status==="no_contact"?<p className="text-sm text-muted">Ajoute une adresse e-mail ou un téléphone valide à la fiche avant de créer une invitation.</p>:<>
      <p className="text-sm text-muted">{status==="invited"?"Une invitation est en cours. Un nouveau code annule le précédent.":"Le client accepte lui-même le rattachement depuis son espace passager."} Le code expire après 24 h. Aucun message automatique.</p>
      <form action={action} className="grid gap-3">
        <fieldset className="grid gap-2"><legend className="text-sm font-semibold">Le client vérifie son identité par :</legend>
        {hasEmail && <label className="flex items-center gap-2 text-sm"><input type="radio" name="kind" value="email" required defaultChecked className="size-4 accent-brand"/>E-mail</label>}
        {hasPhone && <label className="flex items-center gap-2 text-sm"><input type="radio" name="kind" value="phone" required defaultChecked={!hasEmail} className="size-4 accent-brand"/>Téléphone (SMS)</label>}</fieldset>
        <FormMessage state={state}/><SubmitButton pending="Création…">{status==="invited"?"Renouveler le code":"Créer un code d’invitation"}</SubmitButton>
      </form>
      {status==="invited"&&state?.code&&<div className="grid gap-2 rounded-xl bg-sunken p-3">
        <label htmlFor="invite-code" className="text-sm font-semibold">Code à copier pour ce client</label>
        <input id="invite-code" readOnly value={state.code} className="min-h-12 rounded-xl border border-line bg-surface px-3 font-mono text-sm"/>
        <p className="text-xs text-muted">Le client ouvre /passager après avoir vérifié son contact (e-mail ou téléphone), puis saisit ce code.</p>
      </div>}
      </>}
    {(status==="linked"||status==="invited")&&<form action={revokeAction} className="grid gap-2 border-t border-line pt-3">
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" value="yes" required className="mt-1 size-4 accent-brand"/>Confirmer la révocation. Les courses et factures restent dans le dossier.</label>
      <FormMessage state={revoke}/><SubmitButton pending="Révocation…">Révoquer le rattachement ou le code</SubmitButton>
    </form>}
  </section>;
}
