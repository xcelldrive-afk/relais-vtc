"use client";
import Link from "next/link";
import { useActionState } from "react";
import { btn } from "@/components/ui";
import { FormMessage, SubmitButton } from "@/components/form";
import { confirmLinkAction, previewLinkAction, unlinkLinkAction,confirmPendingInvitationAction,dismissPendingInvitationAction,changeInvitationAccountAction } from "./actions";
export function LinkForm(){
  const [preview,check]=useActionState(previewLinkAction,null);
  const [result,confirm]=useActionState(confirmLinkAction,null);
  return <section className="grid gap-4 rounded-2xl border border-line bg-raised p-5">
    <h2 className="font-display text-xl font-bold">Rattacher mon compte</h2>
    <p className="text-sm text-muted">Demandez un code à votre chauffeur. Il est valable 24 heures et réservé à votre adresse e-mail ou téléphone vérifié.</p>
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
  const [state,action,pending]=useActionState(unlinkLinkAction,null);
  return <form action={action} className="grid gap-3 pt-2">
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" value="yes" required className="mt-1 size-4 accent-brand"/>Je confirme vouloir dissocier mon compte. Mes anciennes courses et factures ne seront pas supprimées.</label>
    <FormMessage state={state}/><button type="submit" disabled={pending} className={btn.secondary}>{pending?"Dissociation…":"Dissocier mon compte"}</button>
  </form>;
}

export function PendingInvitationForm({company,invitationReference}:{company:string;invitationReference:string}){
 const [state,action]=useActionState(confirmPendingInvitationAction,null);
 return <section className="relais-reveal grid min-w-0 grid-cols-1 gap-4 rounded-[1.5rem] border border-brand/30 bg-raised p-5">
  <div><p className="text-xs font-bold text-brand">Invitation vérifiée</p><h2 className="mt-1 break-words font-display text-2xl font-bold">{company}</h2><p className="mt-2 text-sm text-muted">Votre identité correspond à l’invitation de votre chauffeur. Confirmez le rattachement pour terminer votre inscription.</p></div>
  <form action={action} className="grid min-w-0 grid-cols-1 gap-3">
   <input type="hidden" name="invitationReference" value={invitationReference}/>
   <label className="flex items-start gap-2 text-sm"><input type="checkbox" required name="consent" value="yes" className="mt-1 size-4 shrink-0 accent-brand"/>Je souhaite rattacher mon compte à ce chauffeur. Je pourrai le dissocier à tout moment. Aucune course ni aucun paiement n’est déclenché.</label>
   <FormMessage state={state}/><SubmitButton pending="Confirmation…">Terminer mon inscription</SubmitButton>
  </form>
  <form action={dismissPendingInvitationAction}><button type="submit" className="min-h-11 text-sm font-semibold text-muted underline">Refuser cette invitation</button></form>
 </section>;
}
export function PendingInvitationUnavailable({linked=false,phone=false}:{linked?:boolean;phone?:boolean}){
 return <section className="grid gap-3 rounded-2xl bg-accent-soft p-4 text-sm">
  <h2 className="font-display text-lg font-bold">Invitation à vérifier</h2>
  <p>{linked?"Votre compte est déjà rattaché à un chauffeur. Vous pouvez conserver ce lien ou le dissocier avant d’accepter une nouvelle invitation.":"Le lien a expiré, ou votre identité vérifiée ne correspond pas au contact renseigné par le chauffeur. Utilisez le bon compte ou demandez un nouveau lien."}</p>
  {!linked&&phone&&<Link href="/connexion/telephone?mode=associer" className="min-h-11 content-center font-semibold text-brand underline">Vérifier mon numéro de téléphone</Link>}
  <form action={changeInvitationAccountAction}><button type="submit" className="min-h-11 font-semibold text-brand underline">Utiliser un autre compte</button></form>
  <form action={dismissPendingInvitationAction}><button type="submit" className="min-h-11 font-semibold underline">Annuler cette invitation</button></form>
 </section>;
}
