"use server";
import {notFound} from "next/navigation";
import {revalidatePath} from "next/cache";
import {scheduleAlerts} from "@/lib/alerts";
import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {hasFullApp} from "@/lib/pilot-config";
import {field,type FormState} from "@/lib/form-state";
import {changeId,changeReference} from "@/lib/passenger-change-input";
import {submitPassengerChange} from "@/lib/passenger-change-requests";

export async function requestChangeAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!hasFullApp(process.env))notFound();
 const identity=passengerIdentity(await getCurrentUser());
 if(!identity)return {error:"Connectez-vous avec votre compte vérifié."};
 const reference=field(form,"reference"),request=field(form,"request"),kind=field(form,"kind"),note=field(form,"note");
 if(!changeReference.test(reference)||!changeId.test(request)||(kind!=="modify"&&kind!=="cancel")||!note||note.length>500||field(form,"ack")!=="on")
  return {error:"Précisez votre demande et confirmez son envoi."};
 try{
  const result=await submitPassengerChange(identity.id,{reference,request,kind,note});
  revalidatePath("/passager/courses/gestion");revalidatePath("/espace/courses/[id]","page");
  if(result==="saved")scheduleAlerts();
  if(result==="saved")return {info:"Demande enregistrée. Votre dossier reste inchangé tant que votre chauffeur n’a pas confirmé la suite."};
  if(result==="pending")return {error:"Une demande attend déjà d’être lue par votre chauffeur. Actualisez le dossier."};
  return {error:"Cette demande n’est plus disponible. Vérifiez le dossier."};
 }catch{return {error:"Enregistrement non vérifiable. Actualisez le dossier avant de recommencer."};}
}
