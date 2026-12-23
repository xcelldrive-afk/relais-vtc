"use server";
import {notFound} from "next/navigation";
import {revalidatePath} from "next/cache";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {field,type FormState} from "@/lib/form-state";
import {proposeFleetUse,respondFleetUse} from "@/lib/drivers/fleet-use";
const path=(fleet:string)=>`/espace/profil/flotte/${fleet}/affectations`;
function outcome(r:string,fleet:string):FormState{
 const errors:Record<string,string>={unavailable:"Cette proposition ou cet accès n’est plus disponible.",stale:"Cette saisie a déjà été utilisée. Actualise avant une nouvelle proposition.",invalid:"Le créneau doit être futur, de 24 h maximum, dans les 31 prochains jours.",conflict:"Ce créneau chevauche une autre proposition ou un créneau accepté.",limit:"Le plafond de 100 propositions ouvertes est atteint.",agenda:"Un conflit avec ton agenda actuel empêche l’acceptation. Vérifie ton planning."};
 if(errors[r])return {error:errors[r]};
 const messages:Record<string,string>={proposed:"Mise à disposition proposée. Le collègue doit l’accepter.",accepted:"Créneau accepté dans la préparation interne. Aucune réservation ni disponibilité n’a été modifiée.",existing:"Cette action a déjà été enregistrée.",ended:"Créneau retiré."};
 if(!messages[r])return {error:"Action non confirmée."};
 revalidatePath(path(fleet));revalidatePath("/espace/profil/flotte/suivi");return {info:messages[r]};
}
export async function proposeUseAction(fleet:string,_previous:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();const driver=await driverIdOrRedirect();
 if(field(form,"confirm")!=="yes")return {error:"Confirme explicitement cette proposition."};
 try{return outcome(await proposeFleetUse(driver,fleet,{share:field(form,"share"),target:field(form,"target"),request:field(form,"request"),start:field(form,"start"),end:field(form,"end")}),fleet);}catch{return {error:"Proposition non confirmée. Vérifie les dates, les droits et le créneau (heure de Paris)."};}
}
export async function respondUseAction(fleet:string,proposal:string,kind:string,_previous:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();const driver=await driverIdOrRedirect();
 if(field(form,"confirm")!=="yes")return {error:"Confirme explicitement cette action."};
 try{return outcome(await respondFleetUse(driver,fleet,proposal,kind),fleet);}catch{return {error:"Action non confirmée. Actualise avant de réessayer."};}
}
