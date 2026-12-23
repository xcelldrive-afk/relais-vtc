"use server";
import {notFound} from "next/navigation";
import {revalidatePath} from "next/cache";
import {adminIdOrNotFound} from "@/lib/admin-guard";
import {withUser} from "@/lib/db";
import {isDriverPilot} from "@/lib/pilot-config";
import {field,type FormState} from "@/lib/form-state";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function openNetworkRoundAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const id=await adminIdOrNotFound();
 const ref=field(form,"reference"),targets=form.getAll("target");
 if(!/^RV-\d{4}-\d{6}$/.test(ref)||field(form,"ack")!=="on"||targets.length<2||targets.length>5||
    targets.some(t=>typeof t!=="string"||!uuid.test(t))||new Set(targets.map(t=>String(t).toLowerCase())).size!==targets.length)
   return {error:"Sélectionnez 2 à 5 chauffeurs distincts et vérifiez la demande."};
 try{
  const [rows]=await withUser(id,sql=>[sql`SELECT app.admin_open_network_quote_round(${ref},${targets as string[]}::uuid[]) AS id`]);
  revalidatePath("/admin/dispatch/agenda");revalidatePath("/espace/propositions/comparaison");
  return typeof rows[0]?.id==="string"?{info:"Tour ouvert dans le pilote. Aucun chauffeur n’est engagé."}:{error:"Tour non ouvert : vérifiez la commission, les critères et les propositions déjà ouvertes."};
 }catch{return {error:"Impossible de vérifier l’ouverture. Actualisez avant de recommencer."};}
}

export async function checkNetworkQuoteAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const id=await adminIdOrNotFound(),ref=field(form,"reference"),invite=field(form,"invite"),raw=field(form,"cents");
 if(!/^RV-\d{4}-\d{6}$/.test(ref)||!uuid.test(invite)||!/^\d{3,7}$/.test(raw)||Number(raw)<100||Number(raw)>1_000_000||field(form,"ack")!=="on")
  return {error:"Vérifiez le montant exact et confirmez le contrôle."};
 try{
  const [rows]=await withUser(id,sql=>[sql`SELECT app.admin_check_selected_network_quote(${ref},${invite}::uuid,${Number(raw)}::integer) AS status`]);
  revalidatePath("/espace/courses/[id]","page");revalidatePath("/admin/dispatch/agenda");revalidatePath("/passager/courses/comparaison");
  if(rows[0]?.status==="checked")return {info:"Contrôle interne enregistré. Aucune offre n’a été envoyée."};
  if(rows[0]?.status==="ineligible")return {error:"Le chauffeur ne remplit plus tous les critères. Aucun engagement n’a été pris."};
  return {error:"Contrôle indisponible : vérifiez la préférence et l’échéance."};
 }catch{return {error:"Contrôle non vérifiable. Actualisez avant de recommencer."};}
}

export async function sendNetworkQuoteOfferAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const id=await adminIdOrNotFound(),ref=field(form,"reference"),invite=field(form,"invite"),raw=field(form,"cents");
 if(!/^RV-\d{4}-\d{6}$/.test(ref)||!uuid.test(invite)||!/^\d{3,7}$/.test(raw)||Number(raw)<100||Number(raw)>1_000_000||field(form,"ack")!=="on")
  return {error:"Vérifiez le montant exact et confirmez l’envoi de l’offre ciblée."};
 try{
  const [rows]=await withUser(id,sql=>[sql`SELECT app.admin_send_selected_network_offer(${ref},${invite}::uuid,${Number(raw)}::integer) AS status`]);
  revalidatePath("/espace/courses/[id]","page");revalidatePath("/admin/dispatch/agenda");revalidatePath("/passager/courses/comparaison");revalidatePath("/espace/propositions");
  if(rows[0]?.status==="sent")return {info:"Offre interne enregistrée. Consultez son statut : l’attribution dépend de l’acceptation du chauffeur."};
  if(rows[0]?.status==="ineligible")return {error:"Le chauffeur ne remplit plus tous les critères ; aucune offre n’a été envoyée."};
  if(rows[0]?.status==="price_changed")return {error:"Le tarif exige un nouveau devis accepté par le passager."};
  return {error:"Offre indisponible : vérifiez l’accord et l’échéance. Aucun envoi confirmé."};
 }catch{return {error:"Envoi non vérifiable. Actualisez le dossier avant de recommencer."};}
}

export async function replaceNetworkRepriceAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const id=await adminIdOrNotFound(),ref=field(form,"reference"),invite=field(form,"invite"),previous=field(form,"previousCents"),raw=field(form,"cents");
 if(!/^RV-\d{4}-\d{6}$/.test(ref)||!uuid.test(invite)||!/^\d{1,15}$/.test(previous)||!/^\d{3,7}$/.test(raw)
 ||!Number.isSafeInteger(Number(previous))||Number(previous)<=0||Number(raw)<100||Number(raw)>1_000_000||Number(previous)===Number(raw)||field(form,"ack")!=="on")
  return {error:"Vérifiez les deux montants et confirmez le remplacement du dossier."};
 try{
  const [rows]=await withUser(id,sql=>[sql`SELECT app.admin_replace_network_reprice(${ref},${invite}::uuid,${Number(previous)}::bigint,${Number(raw)}::integer) AS status`]);
  revalidatePath("/espace/courses/[id]","page");revalidatePath("/espace/courses");revalidatePath("/admin/dispatch/agenda");revalidatePath("/admin/dispatch/suivi");revalidatePath("/admin/reservations");revalidatePath("/passager/courses/comparaison");revalidatePath("/passager/courses");revalidatePath("/espace/propositions");
  if(rows[0]?.status==="sent")return {info:"Nouveau dossier enregistré, offre ciblée créée. L’attribution reste soumise à l’acceptation du chauffeur."};
  if(rows[0]?.status==="ineligible")return {error:"Le chauffeur ne remplit plus tous les critères ; aucun remplacement ni offre."};
  return {error:"Le remplacement n’est pas disponible : vérifiez l’accord, le dossier et son échéance."};
 }catch{return {error:"Remplacement non vérifiable. Actualisez le dossier avant de recommencer."};}
}
