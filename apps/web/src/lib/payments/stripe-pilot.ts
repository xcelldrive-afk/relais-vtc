import "server-only";
import Stripe from "stripe";
import {assertDriverPilotConfig} from "../pilot-config";
import {checkoutPayload,isPilotCheckoutEnabled} from "./pilot-checkout";

function stripePilot(){
 if(!isPilotCheckoutEnabled(process.env))throw new Error("Paiement de test désactivé");
 assertDriverPilotConfig(process.env);
 return new Stripe(process.env.RELAIS_PILOT_STRIPE_RESTRICTED_KEY!,{maxNetworkRetries:1,timeout:10_000});
}
export type CheckoutAttempt={id:string;reference:string;cents:number;expiresAt:number;returnOrigin:string;sessionId:string|null};

export async function stripeCheckout(attempt:CheckoutAttempt){
 const stripe=stripePilot();
 // La clé idempotente et les paramètres sont figés pour toute la tentative; aucun nouvel encaissement de test en cas de rechargement.
 const session=attempt.sessionId?await stripe.checkout.sessions.retrieve(attempt.sessionId):
  await stripe.checkout.sessions.create(checkoutPayload(attempt),{idempotencyKey:`relais-pilot-${attempt.id}`});
 if(session.livemode!==false||session.mode!=="payment"||!/^cs_test_[A-Za-z0-9_]{1,250}$/.test(session.id)||
  session.metadata?.relais_mode!=="pilot"||session.metadata?.relais_checkout!==attempt.id||session.amount_total!==attempt.cents||session.currency!=="eur"||
  (attempt.sessionId&&session.id!==attempt.sessionId)) throw new Error("Session de test incohérente");
 if(session.payment_status!=="unpaid"||session.status!=="open"||!session.url)return {id:session.id,url:null};
 const u=new URL(session.url);
 if(u.protocol!=="https:"||u.hostname!=="checkout.stripe.com"||u.port||u.username||u.password)throw new Error("Adresse de paiement refusée");
 return {id:session.id,url:u.href};
}
export function verifyPilotStripeEvent(body:string,signature:string){
 return stripePilot().webhooks.constructEvent(body,signature,process.env.RELAIS_PILOT_STRIPE_WEBHOOK_SECRET!);
}
