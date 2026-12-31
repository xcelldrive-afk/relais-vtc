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

export type ChangeFormState=(NonNullable<FormState>&{reviewRequired?:boolean})|null;

export async function requestChangeAction(prev:ChangeFormState,form:FormData):Promise<ChangeFormState>{
 if(!hasFullApp(process.env))notFound();
 const identity=passengerIdentity(await getCurrentUser());
 if(!identity)return {error:"Connectez-vous avec votre compte vérifié."};
 if(prev?.reviewRequired)return prev;
 const reference=field(form,"reference"),request=field(form,"request"),kind=field(form,"kind"),note=field(form,"note");
 if(!changeReference.test(reference)||!changeId.test(request)||(kind!=="modify"&&kind!=="cancel")||!note||note.length>500||field(form,"ack")!=="on")
  return {error:"Précisez votre demande et confirmez son envoi."};
 let result:Awaited<ReturnType<typeof submitPassengerChange>>;
 try{
  result=await submitPassengerChange(identity.id,{reference,request,kind,note});
 }catch{return {reviewRequired:true,error:"Enregistrement non vérifiable. Vérifiez la dernière demande dans votre dossier avant tout nouvel envoi."};}
 // Une panne de cache ou de planification ne change pas le résultat de la transaction.
 try{revalidatePath("/passager/courses/gestion");revalidatePath("/espace/courses/[id]","page");}catch{console.error("[demande passager] actualisation indisponible");}
 if(result==="saved"){
  try{scheduleAlerts();}catch{console.error("[demande passager] planification des alertes indisponible");}
  return {reviewRequired:true,info:"Demande enregistrée. Votre dossier reste inchangé tant que votre chauffeur n’a pas confirmé la suite."};
 }
 if(result==="pending")return {reviewRequired:true,error:"Une demande attend déjà la lecture de votre chauffeur. Vérifiez le dossier."};
 return {reviewRequired:true,error:"Cette demande n’est plus disponible. Vérifiez le dossier."};
}
