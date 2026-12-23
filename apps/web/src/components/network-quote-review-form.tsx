"use client";
import {useActionState} from "react";
import {FormMessage,SubmitButton} from "@/components/form";
import type {PrivateNetworkQuoteReview} from "@/lib/network-publication";
import {reviewNetworkQuoteAction} from "@/app/espace/courses/[id]/network-publication-action";
import {checkNetworkQuoteAction} from "@/app/admin/dispatch/agenda/network-quote-actions";
export function NetworkQuoteReviewForm({reference,review,mode}:{reference:string;review:PrivateNetworkQuoteReview;mode:"owner"|"admin"}){
 const [state,action]=useActionState(mode==="owner"?reviewNetworkQuoteAction:checkNetworkQuoteAction,null);
 if(mode==="owner"?review.state!=="awaiting_owner":review.state!=="awaiting_admin")return null;
 return <form action={action} className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border border-hairline bg-raised p-4">
  <input type="hidden" name="reference" value={reference}/><input type="hidden" name="invite" value={review.invite_id}/><input type="hidden" name="cents" value={review.total_cents}/>
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" required name="ack" className="mt-1 size-4 shrink-0"/>{mode==="owner"?"Je transmets ce prix exact pour le contrôle interne, sans modifier la réservation ni engager le chauffeur.":"Je demande un nouveau contrôle de ce chauffeur et de ce montant. Aucun envoi d’offre ni changement de prix à cette étape."}</label>
  <FormMessage state={state}/><SubmitButton pending="Vérification…">{mode==="owner"?"Transmettre pour contrôle":"Vérifier le chauffeur choisi"}</SubmitButton>
 </form>;
}
