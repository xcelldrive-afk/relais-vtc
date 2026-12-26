"use server";
import {notFound,redirect} from "next/navigation";
import {getCurrentUser} from "@/lib/auth";
import {passengerIdentity} from "@/lib/passenger-identity";
import {isPilotCheckoutEnabled,paymentReference,paymentSnapshot} from "@/lib/payments/pilot-checkout";
import {openPassengerCheckout} from "@/lib/payments/passenger-payment";
import {siteOrigin} from "@/lib/site-origin";
import {field,type FormState} from "@/lib/form-state";
export async function payPilotAction(_prev:FormState,form:FormData):Promise<FormState>{
 if(!isPilotCheckoutEnabled(process.env))notFound();
 const identity=passengerIdentity(await getCurrentUser());
 if(!identity)return {error:"Connectez-vous avec votre compte vérifié."};
 const ref=field(form,"reference"),snapshot=field(form,"snapshot"),raw=field(form,"cents");
 if(!paymentReference(ref)||!paymentSnapshot(snapshot)||!/^\d{2,7}$/.test(raw)||field(form,"ack")!=="on")return {error:"Vérifiez le trajet et confirmez le montant TTC en mode test."};
 const cents=Number(raw);if(cents<50||cents>1_000_000)return {error:"Montant non disponible."};
 let url:string|null;
 try{url=await openPassengerCheckout(identity.id,ref,snapshot,cents,await siteOrigin());}
 catch{return {error:"Le paiement de test n’a pas pu être vérifié. Réactualisez ce dossier avant de réessayer."};}
 if(!url)return {error:"Le dossier ou la session de test n’est plus disponible. Actualisez le dossier."};
 redirect(url);
}
