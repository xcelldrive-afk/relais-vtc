"use server";
import {notFound} from "next/navigation";
import {revalidatePath} from "next/cache";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {isDriverPilot} from "@/lib/pilot-config";
import {field,type FormState} from "@/lib/form-state";
import {mutateFleet} from "@/lib/drivers/fleet-teams";
export async function fleetAction(_previous:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const id=await driverIdOrRedirect(),kind=field(form,"kind");
 if(["accept","remove","revoke","proposeManager","acceptManager","endManager"].includes(kind)&&field(form,"confirm")!=="yes")return {error:"Confirme explicitement cette action."};
 try{
  const result=await mutateFleet(id,{kind,name:field(form,"name"),fleet:field(form,"fleet"),reference:field(form,"reference"),invite:field(form,"invite"),member:field(form,"member"),grant:field(form,"grant")});
  if(result==="unavailable"||result==="invalid")return {error:"Action non disponible. Vérifie la référence, les droits ou l’expiration."};
  if(result==="conflict")return {error:"Tu disposes déjà d’une équipe."};
  if(result==="limit")return {error:"La limite de membres et invitations actives est atteinte."};
  revalidatePath("/espace/profil/flotte");
  const messages={reference:"Ta référence est disponible.",created:"Équipe créée.",existing:"Cette équipe, invitation ou appartenance existe déjà.",invited:"Invitation disponible dans l’espace privé du chauffeur. Aucun message externe n’a été envoyé.",accepted:"Tu as rejoint l’équipe.",revoked:"Invitation retirée.",removed:"Appartenance terminée.",proposed:"Délégation proposée. Le chauffeur doit encore l’accepter.",delegated:"Délégation acceptée. Tu peux gérer tes invitations.",ended:"Délégation terminée. Ses invitations non acceptées sont retirées."};
  return {info:messages[result]};
 }catch{return {error:"Impossible d’enregistrer cette action. Vérifie les informations ou réessaie."};}
}
