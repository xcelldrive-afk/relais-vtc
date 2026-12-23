"use server";
import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {validClientInvitation,invitationDestination} from "@/lib/client-invitation";
import {storePendingClientInvite} from "@/lib/pending-client-invite";
import {isDriverPilot} from "@/lib/pilot-config";
export async function beginClientInvitationAction(input:unknown):Promise<{destination:string}|{error:string}>{
 if(!isDriverPilot(process.env))return {error:"Invitation indisponible."};
 const invitation=validClientInvitation(input);
 if(!invitation)return {error:"Lien d’invitation incomplet. Demandez un nouveau lien à votre chauffeur."};
 try{
  // Ni compte ni rattachement créés à ce stade. Le contact sera vérifié par Auth.
  await storePendingClientInvite(invitation);
  const identity=passengerIdentity(await getCurrentUser().catch(()=>null));
  return {destination:invitationDestination(invitation.kind,!!identity)};
 }catch{return {error:"Impossible de conserver l’invitation. Réessayez depuis votre navigateur."};}
}
