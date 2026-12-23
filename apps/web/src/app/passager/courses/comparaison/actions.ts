"use server";
import {notFound} from "next/navigation";
import {revalidatePath} from "next/cache";
import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {withUser} from "@/lib/db";
import {isDriverPilot} from "@/lib/pilot-config";
import {field,type FormState} from "@/lib/form-state";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function choosePassengerQuoteAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const identity=passengerIdentity(await getCurrentUser());
 if(!identity)return {error:"Connectez-vous avec votre compte vérifié."};
 const ref=field(form,"reference"),invite=field(form,"invite"),raw=field(form,"cents");
 if(!/^RV-\d{4}-\d{6}$/.test(ref)||!uuid.test(invite)||!/^\d{3,7}$/.test(raw)||field(form,"ack")!=="on"||Number(raw)<100||Number(raw)>1_000_000)
  return {error:"Vérifiez la proposition et confirmez votre choix."};
 try{
  const [rows]=await withUser(identity.id,sql=>[sql`SELECT app.passenger_choose_network_quote(${ref},${invite}::uuid,${Number(raw)}::integer) AS status`]);
  revalidatePath("/passager/courses/comparaison");revalidatePath("/espace/courses/[id]","page");
  return rows[0]?.status==="saved"?{info:"Votre préférence a été enregistrée. Elle doit encore être validée par votre chauffeur."}:{error:"Cette proposition n’est plus disponible, ou un choix a déjà été enregistré."};
 }catch{return {error:"Impossible de vérifier le choix. Actualisez avant de recommencer."};}
}

export async function confirmPassengerQuoteAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const identity=passengerIdentity(await getCurrentUser());
 if(!identity)return {error:"Connectez-vous avec votre compte vérifié."};
 const ref=field(form,"reference"),invite=field(form,"invite"),raw=field(form,"cents");
 if(!/^RV-\d{4}-\d{6}$/.test(ref)||!uuid.test(invite)||!/^\d{3,7}$/.test(raw)||field(form,"ack")!=="on"||Number(raw)<100||Number(raw)>1_000_000)
  return {error:"Vérifiez le montant exact et confirmez votre accord."};
 try{
  const [rows]=await withUser(identity.id,sql=>[sql`SELECT app.passenger_confirm_network_quote(${ref},${invite}::uuid,${Number(raw)}::integer) AS status`]);
  revalidatePath("/passager/courses/comparaison");revalidatePath("/espace/courses/[id]","page");revalidatePath("/admin/dispatch/agenda");
  if(rows[0]?.status==="saved")return {info:"Votre accord est enregistré. La course reste soumise à l’acceptation du chauffeur ; aucun paiement n’a été déclenché."};
  if(rows[0]?.status==="price_changed")return {error:"Un nouveau devis est nécessaire avant de confirmer ce montant."};
  return {error:"Cette proposition n’est plus confirmable. Actualisez le dossier."};
 }catch{return {error:"Accord non vérifiable. Actualisez avant de recommencer."};}
}

export async function consentPassengerRepriceAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const identity=passengerIdentity(await getCurrentUser());
 if(!identity)return {error:"Connectez-vous avec votre compte vérifié."};
 const ref=field(form,"reference"),invite=field(form,"invite"),previous=field(form,"previousCents"),raw=field(form,"cents");
 if(!/^RV-\d{4}-\d{6}$/.test(ref)||!uuid.test(invite)||!/^\d{1,15}$/.test(previous)||!/^\d{3,7}$/.test(raw)
 ||!Number.isSafeInteger(Number(previous))||Number(previous)<=0||Number(raw)<100||Number(raw)>1_000_000||Number(previous)===Number(raw)||field(form,"ack")!=="on")
  return {error:"Vérifiez les deux montants exacts et confirmez votre accord."};
 try{
  const [rows]=await withUser(identity.id,sql=>[sql`SELECT app.passenger_consent_network_reprice(${ref},${invite}::uuid,${Number(previous)}::bigint,${Number(raw)}::integer) AS status`]);
  revalidatePath("/passager/courses/comparaison");revalidatePath("/espace/courses/[id]","page");revalidatePath("/admin/dispatch/agenda");
  return rows[0]?.status==="saved"?{info:"Votre accord sur le nouveau prix est enregistré. Le dossier initial reste inchangé ; aucun paiement ni chauffeur engagé."}:{error:"Ce nouveau prix ne peut plus être accepté. Actualisez le dossier."};
 }catch{return {error:"Accord non vérifiable. Actualisez avant de recommencer."};}
}
