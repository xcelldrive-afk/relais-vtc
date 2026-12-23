"use client";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form";
import { confirmLinkAction, previewLinkAction, unlinkLinkAction } from "./actions";
export function LinkForm(){
  const [preview,check]=useActionState(previewLinkAction,null);
  const [result,confirm]=useActionState(confirmLinkAction,null);
  return <section className="grid gap-4 rounded-3xl border border-line bg-raised p-5">
    <h2 className="font-display text-xl font-bold">Rattacher mon compte</h2>
    <p className="text-sm text-muted">Demande un code à ton chauffeur. Il est valable 24 heures et réservé à ton adresse e-mail ou téléphone vérifié.</p>
    <form action={check} className="grid gap-3">
      <label htmlFor="link-code" className="text-sm font-semibold">Code fourni par mon chauffeur</label>
      <input id="link-code" name="code" required autoComplete="off" spellCheck={false} maxLength={60} className="min-h-12 rounded-xl border border-line bg-surface px-3 text-base" />
      <FormMessage state={preview}/>
      <SubmitButton pending="Vérification…">Vérifier le code</SubmitButton>
    </form>
    {preview?.company && preview.code && <form action={confirm} className="grid gap-3 rounded-2xl bg-brand-soft p-4">
      <strong>Chauffeur : {preview.company}</strong>
      <input type="hidden" name="code" value={preview.code}/>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" value="yes" required className="mt-1 size-4 accent-brand"/>Je souhaite rattacher mon compte à ce chauffeur. Je pourrai le dissocier à tout moment. Aucune course ni aucun paiement ne sera déclenché.</label>
      <FormMessage state={result}/>
      <SubmitButton pending="Confirmation…">Confirmer le rattachement</SubmitButton>
    </form>}
  </section>;
}
export function UnlinkForm(){
  const [state,action]=useActionState(unlinkLinkAction,null);
  return <form action={action} className="grid gap-3 rounded-2xl border border-line bg-raised p-4">
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" value="yes" required className="mt-1 size-4 accent-brand"/>Je confirme vouloir dissocier mon compte. Mes anciennes courses et factures ne seront pas supprimées.</label>
    <FormMessage state={state}/><SubmitButton pending="Dissociation…">Dissocier mon compte</SubmitButton>
  </form>;
}
