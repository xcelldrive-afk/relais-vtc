"use client";
import {formatEuros} from "@relais/shared";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import type {PrivateNetworkQuoteReview} from "@/lib/network-publication";
import {reviewNetworkQuoteAction} from "@/app/espace/courses/[id]/network-publication-action";
import {checkNetworkQuoteAction,sendNetworkQuoteOfferAction,replaceNetworkRepriceAction} from "@/app/admin/dispatch/agenda/network-quote-actions";
export function NetworkQuoteReviewForm({reference,review,mode}:{reference:string;review:PrivateNetworkQuoteReview;mode:"owner"|"admin"}){
 const sending=mode==="admin"&&review.state==="consented"&&review.can_finalize===true;
 const replacing=mode==="admin"&&review.state==="checked"&&review.reprice?.state==="consented"&&review.reprice.new_cents===review.total_cents;
 const [state,action]=useActionState(mode==="owner"?reviewNetworkQuoteAction:replacing?replaceNetworkRepriceAction:sending?sendNetworkQuoteOfferAction:checkNetworkQuoteAction,null);
 if(mode==="owner"?review.state!=="awaiting_owner":review.state!=="awaiting_admin"&&!sending&&!replacing)return null;
 return <form action={action} className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border border-hairline bg-raised p-4">
  <input type="hidden" name="reference" value={reference}/><input type="hidden" name="invite" value={review.invite_id}/><input type="hidden" name="cents" value={review.total_cents}/>
  {replacing&&review.reprice&&<div className="rounded-xl bg-brand-soft p-3 text-sm"><strong>Remplacer le dossier initial</strong><p className="mt-1 text-muted">{formatEuros(review.reprice.previous_cents)} TTC → <strong className="text-brand">{formatEuros(review.reprice.new_cents)} TTC</strong>. L’ancien dossier reste dans l’historique, et une seule offre interne sera créée.</p><input type="hidden" name="previousCents" value={review.reprice.previous_cents}/></div>}
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" required name="ack" className="mt-1 size-4 shrink-0"/>{mode==="owner"?"Je transmets ce prix exact pour le contrôle interne, sans modifier la réservation ni engager le chauffeur.":replacing?"Je confirme le remplacement sans paiement et l’envoi au chauffeur choisi, sous réserve de son acceptation.":sending?"Je transmets l’offre interne au chauffeur sélectionné et au prix accepté. Sa réponse reste nécessaire.":"Je demande un nouveau contrôle de ce chauffeur et de ce montant. Aucun envoi d’offre ni changement de prix à cette étape."}</label>
  <FormMessage state={state}/><SubmitButton pending="Vérification…">{mode==="owner"?"Transmettre pour contrôle":replacing?"Remplacer et proposer la course":sending?"Envoyer l’offre au chauffeur":"Vérifier le chauffeur choisi"}</SubmitButton>
 </form>;
}
