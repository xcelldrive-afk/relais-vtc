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
