"use server";
import { revalidatePath } from "next/cache";
import { createClientInvite, revokeClientLink } from "@/lib/client-links";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field,type FormState } from "@/lib/form-state";
import { isDriverPilot } from "@/lib/pilot-config";
type InviteState=({code?:string;expiry?:string}&NonNullable<FormState>)|null;
export async function inviteClientAction(clientId:string,_previous:InviteState,form:FormData):Promise<InviteState>{
  if(!isDriverPilot(process.env))return {error:"Fonction réservée au pilote."};
  const id=await driverIdOrRedirect();
  try{
    const kind=field(form,"kind");
    if(kind!=="email"&&kind!=="phone")return {error:"Choisis le contact à vérifier."};
    const r=await createClientInvite(id,clientId,kind);
    revalidatePath(`/espace/clients/${clientId}`);
    return {code:r.code,expiry:r.expiresAt.toISOString(),info:"Code créé. Communique-le uniquement au client concerné."};
  }catch{return {error:"Invitation indisponible : vérifie la fiche, son e-mail et la migration du pilote."};}
}
export async function revokeClientLinkAction(clientId:string,_previous:FormState,form:FormData):Promise<FormState>{
  if(!isDriverPilot(process.env))return {error:"Fonction réservée au pilote."};
  if(field(form,"confirm")!=="yes")return {error:"Confirme l’annulation ou la dissociation."};
  const id=await driverIdOrRedirect();
  try{await revokeClientLink(id,clientId);}
  catch{return {error:"Dissociation non confirmée."};}
  revalidatePath(`/espace/clients/${clientId}`);
  return {info:"Invitation ou rattachement révoqué."};
}
