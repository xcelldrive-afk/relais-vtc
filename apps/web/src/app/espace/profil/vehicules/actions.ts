"use server";
import {revalidatePath} from "next/cache";
import {notFound} from "next/navigation";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {hasFullApp} from "@/lib/pilot-config";
import {field,type FormState} from "@/lib/form-state";
import {addVehicle,parseVehicle,saveVehicleDates,saveVehicleCard,setRideVehicle,vehicleByPlate,type RideVehicle} from "@/lib/drivers/vehicle-inventory";
const path="/espace/profil/vehicules";
function chosen(r:RideVehicle):FormState{
 if(r.result==="busy")return {error:"Tu as une course en cours. Termine-la, puis change de véhicule."};
 if(r.result==="plate")return {error:"Cette fiche n’a pas d’immatriculation. Ajoute le véhicule à nouveau, avec sa plaque."};
 if(r.result==="unavailable")return {error:"Ce véhicule n’est pas accessible dans ton inventaire."};
 return {info:"C’est le véhicule de tes courses. Tes clients le voient."+(r.tooSmall?` Attention : ${r.tooSmall} course${r.tooSmall>1?"s":""} à venir ${r.tooSmall>1?"ont":"a"} plus de passagers que de places.`:"")};
}
export async function setRideVehicleAction(vehicle:string,_previous:FormState,_form:FormData):Promise<FormState>{
 if(!hasFullApp(process.env))notFound();const driver=await driverIdOrRedirect();
 try{const r=chosen(await setRideVehicle(driver,vehicle));revalidatePath(path);return r;}catch{return {error:"Impossible de changer de véhicule. Réessaie dans un instant."};}
}
export async function saveVehicleCardAction(vehicle:string,_previous:FormState,form:FormData):Promise<FormState>{
 if(!hasFullApp(process.env))notFound();const driver=await driverIdOrRedirect();
 try{
  const r=await saveVehicleCard(driver,vehicle,{make:field(form,"make"),model:field(form,"model"),plate:field(form,"plate"),category:field(form,"category"),seats:field(form,"seats"),luggage:field(form,"luggage")});
  if(r==="duplicate")return {error:"Cette immatriculation est déjà sur une autre de tes fiches."};
  if(r==="busy")return {error:"Tu as une course en cours : la marque, le modèle et l’immatriculation se changent après."};
  if(r==="unavailable")return {error:"Ce véhicule n’est pas accessible dans ton inventaire."};
  revalidatePath(path);
  return {info:r==="renamed"?"Fiche enregistrée. XCELL contrôle les pièces de ce véhicule : renvoie-les si elles ont changé.":"Fiche enregistrée."};
 }catch{return {error:"Vérifie la marque, le modèle, l’immatriculation, les places (1 à 8) et les valises (0 à 12)."};}
}
export async function addVehicleAction(_previous:FormState,form:FormData):Promise<FormState>{
 if(!hasFullApp(process.env))notFound();const driver=await driverIdOrRedirect();
 try{
  const r=await addVehicle(driver,{make:field(form,"make"),model:field(form,"model"),plate:field(form,"plate"),category:field(form,"category"),seats:field(form,"seats"),luggage:field(form,"luggage")});
  if(r==="duplicate")return {error:"Cette immatriculation est déjà renseignée dans ton inventaire. Vérifie la fiche existante."};
  revalidatePath(path);
  if(field(form,"rides")!=="oui")return {info:r==="existing"?"Cette fiche existe déjà.":"Véhicule ajouté, gardé en réserve."};
  const id=await vehicleByPlate(driver,parseVehicle({make:field(form,"make"),model:field(form,"model"),plate:field(form,"plate"),category:field(form,"category"),seats:field(form,"seats"),luggage:field(form,"luggage")}).plate);
  return id?chosen(await setRideVehicle(driver,id)):{info:"Véhicule ajouté, gardé en réserve."};
 }catch{return {error:"Impossible d’ajouter le véhicule. Vérifie la marque, le modèle, l’immatriculation et les capacités."};}
}
export async function saveDatesAction(_previous:FormState,form:FormData):Promise<FormState>{
 if(!hasFullApp(process.env))notFound();const driver=await driverIdOrRedirect();
 const insurance=form.get("insurance"),inspection=form.get("inspection"),maintenance=form.get("maintenance");
 if(typeof insurance!=="string"||typeof inspection!=="string"||typeof maintenance!=="string")return {error:"Formulaire incomplet, actualise la page."};
 try{
  const r=await saveVehicleDates(driver,field(form,"vehicle"),field(form,"revision"),{insurance,inspection,maintenance});
  if(r==="stale")return {error:"Une modification a déjà été enregistrée, actualise la page avant de continuer."};
  if(r==="unavailable")return {error:"Ce véhicule n’est pas accessible dans ton inventaire."};
  revalidatePath(path);return {info:"Échéances déclarées enregistrées."};
 }catch{return {error:"Impossible d’enregistrer les dates. Vérifie les dates renseignées."};}
}
