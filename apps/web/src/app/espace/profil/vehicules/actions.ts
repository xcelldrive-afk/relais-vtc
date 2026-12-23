"use server";
import {revalidatePath} from "next/cache";
import {notFound} from "next/navigation";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {field,type FormState} from "@/lib/form-state";
import {addVehicle,saveVehicleDates} from "@/lib/drivers/vehicle-inventory";
const path="/espace/profil/vehicules";
export async function addVehicleAction(_previous:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();const driver=await driverIdOrRedirect();
 try{
  const r=await addVehicle(driver,{make:field(form,"make"),model:field(form,"model"),plate:field(form,"plate"),category:field(form,"category"),seats:field(form,"seats"),luggage:field(form,"luggage")});
  if(r==="duplicate")return {error:"Cette immatriculation est déjà renseignée dans ton inventaire. Vérifie la fiche existante."};
  revalidatePath(path);return {info:r==="existing"?"Cette fiche existe déjà, véhicule non actif.":"Véhicule ajouté à ton inventaire, non actif pour les courses."};
 }catch{return {error:"Impossible d’ajouter le véhicule. Vérifie la marque, le modèle, l’immatriculation et les capacités."};}
}
export async function saveDatesAction(_previous:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();const driver=await driverIdOrRedirect();
 const insurance=form.get("insurance"),inspection=form.get("inspection"),maintenance=form.get("maintenance");
 if(typeof insurance!=="string"||typeof inspection!=="string"||typeof maintenance!=="string")return {error:"Formulaire incomplet, actualise la page."};
 try{
  const r=await saveVehicleDates(driver,field(form,"vehicle"),field(form,"revision"),{insurance,inspection,maintenance});
  if(r==="stale")return {error:"Une modification a déjà été enregistrée, actualise la page avant de continuer."};
  if(r==="unavailable")return {error:"Ce véhicule n’est pas accessible dans ton inventaire."};
  revalidatePath(path);return {info:"Échéances déclarées enregistrées."};
 }catch{return {error:"Impossible d’enregistrer les dates. Vérifie les dates renseignées."};}
}
