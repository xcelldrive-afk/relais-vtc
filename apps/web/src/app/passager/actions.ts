"use server";
import { redirect } from "next/navigation";
import {invitationDestination} from "@/lib/client-invitation";
import {readPendingClientInvite,clearPendingClientInvite,pendingInviteReference} from "@/lib/pending-client-invite";
import { getCurrentUser } from "@/lib/auth";
import { claimClientInvite, previewClientInvite, unlinkPassengerClient } from "@/lib/client-links";
import { passengerIdentity } from "@/lib/passenger-identity";
import { field, type FormState } from "@/lib/form-state";
import { hasFullApp } from "@/lib/pilot-config";

type PreviewState = ({company?:string;code?:string} & NonNullable<FormState>) | null;
const verified = async () => {
  if(!hasFullApp(process.env))return null;
  return passengerIdentity(await getCurrentUser());
};
const invalid="Code non reconnu, expiré ou destiné à une autre adresse e-mail ou un autre téléphone.";
export async function previewLinkAction(_previous:PreviewState,form:FormData):Promise<PreviewState>{
  const u=await verified();
  if(!u)return {error:"Connectez-vous avec une adresse e-mail ou un téléphone vérifié."};
  const code=field(form,"code");
  try{
    const company=u.phone?await previewClientInvite(u.id,code,u.email,u.phone):await previewClientInvite(u.id,code,u.email);
    return company?{company,code}:{error:invalid};
  }catch{return {error:"Vérification indisponible. Réessayez dans un instant."};}
}
export async function confirmLinkAction(_previous:FormState,form:FormData):Promise<FormState>{
  const u=await verified();
  if(!u)return {error:"Connectez-vous avec une adresse e-mail ou un téléphone vérifié."};
  if(field(form,"consent")!=="yes")return {error:"Confirme le rattachement volontaire."};
  let result;
  try{result=u.phone?await claimClientInvite(u.id,field(form,"code"),u.email,u.phone):await claimClientInvite(u.id,field(form,"code"),u.email);}
  catch{return {error:"Confirmation indisponible. Réessayez dans un instant."};}
  if(result==="already_linked")return {error:"Un compte est déjà rattaché. Dissocie-le d'abord si tu souhaites changer."};
  if(result!=="linked")return {error:invalid};
  redirect("/passager");
}
export async function unlinkLinkAction(_previous:FormState,form:FormData):Promise<FormState>{
  const u=await verified();
  if(!u)return {error:"Connectez-vous avec une adresse e-mail ou un téléphone vérifié."};
  if(field(form,"consent")!=="yes")return {error:"Confirme la dissociation."};
  try{await unlinkPassengerClient(u.id);}
  catch{return {error:"Dissociation non confirmée. Réessayez."};}
  redirect("/passager");
}

export async function confirmPendingInvitationAction(_previous:FormState,form:FormData):Promise<FormState>{
 const u=await verified();
 if(!u)return {error:"Connectez-vous avec une adresse e-mail ou un téléphone vérifié."};
 if(field(form,"consent")!=="yes")return {error:"Confirmez le rattachement volontaire."};
 const pending=await readPendingClientInvite();
 if(!pending)return {error:"Invitation non reconnue. Rouvrez le lien de votre chauffeur."};
 // Le cookie peut avoir changé depuis l’affichage du formulaire (autre onglet).
 if(field(form,"invitationReference")!==pendingInviteReference(pending))return {error:"L’invitation a changé. Actualisez cette page, vérifiez le chauffeur affiché puis confirmez à nouveau."};
 let result;
 try{result=u.phone?await claimClientInvite(u.id,pending.code,u.email,u.phone):await claimClientInvite(u.id,pending.code,u.email);}
 catch{return {error:"Confirmation indisponible. Réessayez dans un instant."};}
 if(result==="already_linked")return {error:"Un compte est déjà rattaché. Dissociez-le d’abord si vous souhaitez changer."};
 if(result!=="linked")return {error:invalid};
 await clearPendingClientInvite();
 redirect("/passager");
}
export async function dismissPendingInvitationAction(){
 if(hasFullApp(process.env))await clearPendingClientInvite();
 redirect("/passager");
}
export async function changeInvitationAccountAction(){
 if(!hasFullApp(process.env))redirect("/connexion");
 const pending=await readPendingClientInvite();
 const {getAuth}=await import("@/lib/neon-auth");
 await getAuth().signOut();
 redirect(pending?invitationDestination(pending.kind,false):"/connexion?espace=passager");
}
