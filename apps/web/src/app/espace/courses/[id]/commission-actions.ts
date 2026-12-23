"use server";
import { revalidatePath } from "next/cache";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { withUser } from "@/lib/db";
import { field,type FormState } from "@/lib/form-state";
import { isDriverPilot } from "@/lib/pilot-config";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function saveDispatchCommissionAction(bookingId:string,_previous:FormState,form:FormData):Promise<FormState>{
  if(!isDriverPilot(process.env))return {error:"Fonction réservée au pilote."};
  const id=await driverIdOrRedirect();
  const raw=field(form,"commission");
  if(!uuid.test(bookingId)||!/^(0|[5-9]|1\d|20)(?:[.,]\d{1,2})?$/.test(raw))return {error:"Choisis 0 % ou une commission de 5 à 20 %."};
  const bp=Math.round(Number(raw.replace(",","."))*100);
  if(bp!==0&&(bp<500||bp>2000))return {error:"Choisis 0 % ou une commission de 5 à 20 %."};
  try{
    const [rows]=await withUser(id,sql=>[sql`SELECT app.set_booking_commission_choice(${bookingId}::uuid,${bp}::int) AS status`]);
    if(rows[0]?.status==="locked")return {error:"Le choix est verrouillé : une offre existe ou la course n’est plus modifiable."};
    if(rows[0]?.status!=="saved")return {error:"Choix non confirmé."};
  }catch{return {error:"Choix non enregistré. Vérifie tes droits et la base pilote."};}
  revalidatePath(`/espace/courses/${bookingId}`);
  revalidatePath("/admin/dispatch/agenda");revalidatePath("/admin/dispatch/suivi");
  return {info:"Commission choisie pour cette course. Aucune offre ni aucun paiement déclenché."};
}
