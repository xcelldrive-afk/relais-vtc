"use server";
import {notFound} from "next/navigation";import {revalidatePath} from "next/cache";import {isDriverPilot} from "@/lib/pilot-config";import {driverIdOrRedirect} from "@/lib/driver-guard";import {addMaintenance,cancelMaintenance} from "@/lib/drivers/vehicle-maintenance";import {field,type FormState} from "@/lib/form-state";
const path=(vehicle:string)=>`/espace/profil/vehicules/${vehicle}/entretien`;
export async function addMaintenanceAction(vehicle:string,_previous:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();const driver=await driverIdOrRedirect();
 try{const r=await addMaintenance(driver,vehicle,{request:field(form,"request"),kind:field(form,"kind"),date:field(form,"date"),km:field(form,"km"),cost:field(form,"cost"),note:field(form,"note")});if(r==="conflict")return {error:"Cette saisie a déjà été utilisée. Actualise le carnet avant de recommencer."};if(r==="unavailable")return {error:"Véhicule indisponible."};revalidatePath(path(vehicle));return {info:r==="existing"?"Cette intervention est déjà enregistrée.":"Intervention enregistrée dans le carnet."};}catch{return {error:"Enregistrement non confirmé. Vérifie la date de réalisation, le kilométrage et le coût, puis réessaie sans modifier une saisie déjà envoyée."};}
}
export async function cancelMaintenanceAction(vehicle:string,event:string,_previous:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();const driver=await driverIdOrRedirect();if(field(form,"confirm")!=="yes")return {error:"Confirme que tu veux corriger cette saisie."};
 try{const r=await cancelMaintenance(driver,vehicle,event,field(form,"reason"));if(r==="invalid")return {error:"Indique le motif de correction."};if(r==="unavailable")return {error:"Intervention introuvable."};revalidatePath(path(vehicle));return {info:"Saisie annulée, conservée dans l’historique."};}catch{return {error:"Correction non confirmée. Réessaie après actualisation."};}
}
