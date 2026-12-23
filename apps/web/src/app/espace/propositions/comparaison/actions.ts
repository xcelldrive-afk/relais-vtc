"use server";
import {notFound} from "next/navigation";
import {revalidatePath} from "next/cache";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {withUser} from "@/lib/db";
import {isDriverPilot} from "@/lib/pilot-config";
import {field,type FormState} from "@/lib/form-state";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function answerNetworkQuoteAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const id=await driverIdOrRedirect();
 const invite=field(form,"invite"),mode=field(form,"mode"),raw=field(form,"amount");
 if(!uuid.test(invite)||(mode!=="quote"&&mode!=="decline")||form.getAll("mode").length!==1)return {error:"Demande non reconnue."};
 let cents:number|null=null;
 if(mode==="quote"){
  if(field(form,"ack")!=="on"||!/^(?:0|[1-9]\d{0,4})(?:[,.]\d{1,2})?$/.test(raw))return {error:"Indique un montant TTC en euros, puis confirme ton indication."};
  const [euros,decimal=""]=raw.replace(",",".").split(".");
  cents=Number(euros)*100+Number(decimal.padEnd(2,"0"));
  if(!Number.isInteger(cents)||cents<100||cents>1_000_000)return {error:"Le montant doit être compris entre 1 € et 10 000 €."};
 }
 try{
  const [rows]=await withUser(id,sql=>[sql`SELECT app.answer_network_quote(${invite}::uuid,${cents}::integer) AS status`]);
  revalidatePath("/espace/propositions/comparaison");revalidatePath("/admin/dispatch/agenda");
  return rows[0]?.status==="saved"?{info:mode==="decline"?"Refus enregistré.":"Indication enregistrée. Aucun engagement de course ni paiement."}:{error:"La demande a expiré, changé ou a déjà reçu ta réponse."};
 }catch{return {error:"Réponse non vérifiable. Actualise avant de recommencer."};}
}
