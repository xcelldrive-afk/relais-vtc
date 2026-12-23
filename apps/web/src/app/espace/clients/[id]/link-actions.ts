"use server";
import { revalidatePath } from "next/cache";
import { createClientInvite, revokeClientLink } from "@/lib/client-links";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { field,type FormState } from "@/lib/form-state";
import {siteOrigin} from "@/lib/site-origin";
import {buildClientInvitationUrl} from "@/lib/client-invitation";
import { isDriverPilot,isPilotPhoneAuthEnabled } from "@/lib/pilot-config";
type InviteState=({code?:string;expiry?:string;link?:string}&NonNullable<FormState>)|null;
export async function inviteClientAction(clientId:string,_previous:InviteState,form:FormData):Promise<InviteState>{
  if(!isDriverPilot(process.env))return {error:"Fonction réservée au pilote."};
  const id=await driverIdOrRedirect();
  try{
    const kind=field(form,"kind");
    if(kind!=="email"&&kind!=="phone")return {error:"Choisis le contact à vérifier."};
    if(kind==="phone"&&!isPilotPhoneAuthEnabled(process.env))return {error:"Le SMS n’est pas encore activé sur le pilote. Utilise une invitation par e-mail."};
    const origin=await siteOrigin();
    const r=await createClientInvite(id,clientId,kind);
    const link=buildClientInvitationUrl(origin,{code:r.code,kind});
    revalidatePath(`/espace/clients/${clientId}`);
    return {code:r.code,link,expiry:r.expiresAt.toISOString(),info:"Lien créé. Envoie-le uniquement au client concerné."};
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
