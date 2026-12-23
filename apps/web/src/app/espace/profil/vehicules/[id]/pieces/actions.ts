"use server";
import {notFound} from "next/navigation";import {revalidatePath} from "next/cache";import {isDriverPilot} from "@/lib/pilot-config";import {driverIdOrRedirect} from "@/lib/driver-guard";import {vehicleDocumentStorageEnabled,addVehicleDocument} from "@/lib/drivers/vehicle-documents";import {MAX_DOC_BYTES} from "@/lib/drivers/document-kinds";import {type FormState} from "@/lib/form-state";
export async function uploadVehicleDocAction(vehicle:string,kind:string,_previous:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();const driver=await driverIdOrRedirect();
 if(!vehicleDocumentStorageEnabled())return {error:"Le stockage de test n’est pas encore activé."};
 const file=form.get("file"),expiry=form.get("expiresOn");
 if(!(file instanceof Blob)||file.size<1||file.size>MAX_DOC_BYTES||typeof expiry!=="string")return {error:"Choisis un PDF ou une photo JPEG/PNG de 4 Mo maximum, et vérifie la date."};
 try{const r=await addVehicleDocument(driver,vehicle,{kind,expiresOn:expiry,bytes:new Uint8Array(await file.arrayBuffer())});revalidatePath(`/espace/profil/vehicules/${vehicle}/pieces`);return {info:r==="existing"?"Cette version est déjà déposée.":"Pièce déposée · à vérifier par l’administration."};}catch{return {error:"Envoi non confirmé. Réessaie avec le même fichier et la même date. Aucun justificatif n’est validé automatiquement."};}
}
