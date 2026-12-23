"use server";
import {notFound} from "next/navigation";import {revalidatePath} from "next/cache";import {isDriverPilot} from "@/lib/pilot-config";import {adminIdOrNotFound} from "@/lib/admin-guard";import {reviewVehicleDocument,type ReviewResult} from "@/lib/drivers/vehicle-review";import {field,type FormState} from "@/lib/form-state";
const errors:Record<Exclude<ReviewResult,"approved"|"rejected">,string>={stale:"Le dossier a changé. Actualise la page avant de décider.",invalid:"Confirme la vérification manuelle et renseigne un motif en cas de refus. Une immatriculation est nécessaire pour valider.",unavailable:"Pièce indisponible ou contrôle non activé. Aucune décision enregistrée."};
export async function reviewVehicleDocAction(driver:string,_previous:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();const admin=await adminIdOrNotFound();
 try{const r=await reviewVehicleDocument(admin,driver,{doc:field(form,"doc"),vehicle:field(form,"vehicle"),make:field(form,"make"),model:field(form,"model"),plate:field(form,"plate"),decision:field(form,"decision"),note:field(form,"note"),confirm:field(form,"confirm")});
 if(r!=="approved"&&r!=="rejected")return {error:errors[r]};revalidatePath(`/admin/chauffeurs/${driver}/vehicules`);revalidatePath(`/espace/profil/vehicules/${field(form,"vehicle")}/pieces`);return {info:r==="approved"?"Pièce validée. Statut du véhicule inchangé.":"Pièce refusée avec motif. Statut du véhicule inchangé."};}catch{return {error:"Décision non confirmée. Réessaie après actualisation du dossier."};}
}
