"use server";
import {notFound} from "next/navigation";
import {revalidatePath} from "next/cache";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {field,type FormState} from "@/lib/form-state";
import {isDriverPilot} from "@/lib/pilot-config";
import {changeId} from "@/lib/passenger-change-input";
import {readDriverChange} from "@/lib/passenger-change-requests";
export async function markChangeReadAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const id=await driverIdOrRedirect(),booking=field(form,"booking"),request=field(form,"request");
 if(!changeId.test(booking)||!changeId.test(request))return {error:"Demande invalide."};
 try{
  const result=await readDriverChange(id,booking,request);
  if(result!=="read")return {error:"Demande indisponible."};
  revalidatePath("/passager/courses/gestion");revalidatePath("/espace/courses/[id]","page");
  return {info:"Lecture enregistrée. Aucun changement de réservation."};
 }catch{return {error:"Lecture non vérifiable. Actualisez le dossier."};}
}
