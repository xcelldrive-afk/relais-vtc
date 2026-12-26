import "server-only";
import {withUser,sqlOwner} from "@/lib/db";
import {stripeCheckout,type CheckoutAttempt} from "./stripe-pilot";
import {assertDriverPilotConfig} from "../pilot-config";
import {isPilotCheckoutEnabled,paymentReference,paymentSnapshot,type PaymentEvent} from "./pilot-checkout";
function assertCheckout(){
 if(!isPilotCheckoutEnabled(process.env))throw new Error("Paiement de test désactivé");
 assertDriverPilotConfig(process.env);
}
export type PassengerCheckout={reference:string;pickup:string;dropoff:string;pickup_at:string;passengers:number;luggage:number;
 driver:string|null;cents:number|null;snapshot:string|null;eligible:boolean;retryable?:boolean;payment_state:"none"|"pending"|"paid"|"expired"|"failed"|"review_required"};
export async function passengerCheckout(id:string,ref:string){
 assertCheckout();
 if(!paymentReference(ref))return null;
 const [rows]=await withUser(id,sql=>[sql`SELECT app.passenger_pilot_checkout(${ref}) AS data`]);
 return (rows[0]?.data??null) as PassengerCheckout|null;
}
export async function openPassengerCheckout(id:string,ref:string,snapshot:string,cents:number,origin:string){
 assertCheckout();
 if(!paymentReference(ref)||!paymentSnapshot(snapshot)||!Number.isSafeInteger(cents)||cents<50||cents>1_000_000)return null;
 const [rows]=await withUser(id,sql=>[sql`SELECT app.passenger_prepare_pilot_checkout(${ref},${snapshot},${cents}::integer,${origin}) AS data`]);
 const attempt=(rows[0]?.data??null) as CheckoutAttempt|null;
 // La destination de retour reste celle de la Preview exacte, choisie côté serveur.
 if(!attempt||attempt.returnOrigin!==origin||attempt.reference!==ref||attempt.cents!==cents)return null;
 const session=await stripeCheckout(attempt);
 const bound=await sqlOwner()`SELECT app.bind_pilot_checkout(${attempt.id}::uuid,${session.id}) AS ok`;
 if(bound[0]?.ok!==true)throw new Error("Session non associée au dossier");
 return session.url;
}
export async function applyPaymentEvent(event:PaymentEvent){
 assertCheckout();
 const rows=await sqlOwner()`SELECT app.confirm_pilot_checkout(${event.attempt}::uuid,${event.sessionId},${event.cents}::integer,${event.state}) AS state`;
 return rows[0]?.state;
}
