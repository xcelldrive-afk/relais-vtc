"use server";
import {notFound} from "next/navigation";
import {revalidatePath} from "next/cache";
import {driverIdOrRedirect} from "@/lib/driver-guard";
import {withUser} from "@/lib/db";
import {isDriverPilot} from "@/lib/pilot-config";
import {field,type FormState} from "@/lib/form-state";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function publishQuotesAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isDriverPilot(process.env))notFound();
 const id=await driverIdOrRedirect(),ref=field(form,"reference"),invites=form.getAll("invite");
 if(!/^RV-\d{4}-\d{6}$/.test(ref)||field(form,"ack")!=="on"||invites.length<1||invites.length>5||
   invites.some(i=>typeof i!=="string"||!uuid.test(i))||new Set(invites.map(i=>String(i).toLowerCase())).size!==invites.length)
   return {error:"Sélectionne les propositions à publier et confirme ton choix."};
 try{
  const [rows]=await withUser(id,sql=>[sql`SELECT app.publish_network_quotes(${ref},${invites as string[]}::uuid[]) AS status`]);
  revalidatePath("/espace/courses/[id]","page");revalidatePath("/passager/courses/comparaison");
  return rows[0]?.status==="published"?{info:"Propositions visibles dans le compte passager. Aucun prix ni chauffeur n’est engagé."}:{error:"Publication indisponible : vérifie la comparaison actuelle et les offres déjà publiées."};
 }catch{return {error:"Publication non vérifiable. Actualise avant de recommencer."};}
}
