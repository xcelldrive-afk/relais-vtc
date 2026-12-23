"use server";
import {notFound} from "next/navigation";
import {revalidatePath} from "next/cache";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {field,type FormState} from "@/lib/form-state";
import {changeFleetVehicle,type FleetShareConsent} from "@/lib/drivers/fleet-vehicles";
export async function fleetVehicleAction(fleet:string,target:string,kind:string,consent:FleetShareConsent|null,_previous:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const id=await driverIdOrRedirect();
 if(field(form,"confirm")!=="yes")return {error:"Confirme explicitement ce choix."};
 try{
  const result=await changeFleetVehicle(id,fleet,target,kind,consent);
  if(result==="unavailable")return {error:"Ce véhicule ou ce partage n’est pas accessible."};
  if(result==="stale")return {error:"Ce choix a changé depuis l’ouverture de la page. Actualise avant de donner un nouveau consentement."};
  if(result==="limit")return {error:"Le plafond de 100 partages de véhicules de cette équipe est atteint."};
  revalidatePath(`/espace/profil/flotte/${fleet}/vehicules`);
  if(kind==="share")return {info:result==="existing"?"Ces caractéristiques sont déjà partagées.":"Caractéristiques partagées. Aucune disponibilité ou affectation n’a été modifiée."};
  return {info:"La visibilité de ce consentement est retirée."};
 }catch{return {error:"Action non confirmée. Actualise la page puis réessaie."};}
}
