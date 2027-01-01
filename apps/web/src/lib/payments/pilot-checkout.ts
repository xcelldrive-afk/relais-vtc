import {PILOT_BRANCH,assertDriverPilotConfig} from "../pilot-config";

type Env = Record<string,string|undefined>;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const paymentReference=(v:unknown):v is string=>typeof v==="string"&&/^RV-\d{4}-\d{6}$/.test(v);
export const paymentSnapshot=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{64}$/.test(v);
export function isPilotCheckoutEnabled(env:Env){
 if(env.VERCEL_ENV!=="preview"||env.VERCEL_GIT_COMMIT_REF!==PILOT_BRANCH||env.RELAIS_PILOT!=="1"||
 env.RELAIS_PILOT_DB_NAME!=="relais_pilote"||env.RELAIS_PILOT_CHECKOUT!=="1"||
 !/^rk_test_[A-Za-z0-9_]{20,}$/.test(env.RELAIS_PILOT_STRIPE_RESTRICTED_KEY??"")||
 !/^whsec_[A-Za-z0-9_]{20,}$/.test(env.RELAIS_PILOT_STRIPE_WEBHOOK_SECRET??""))return false;
 try{assertDriverPilotConfig(env);return true;}catch{return false;}
}
export function checkoutPayload(p:{id:string;reference:string;cents:number;expiresAt:number;returnOrigin:string}){
 if(!uuid.test(p.id)||!paymentReference(p.reference)||!Number.isSafeInteger(p.cents)||p.cents<50||p.cents>1_000_000||
  !Number.isSafeInteger(p.expiresAt)||!/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(p.returnOrigin))throw new Error("Paramètres de paiement refusés");
 const returnUrl=`${p.returnOrigin}/passager/courses/paiement?reference=${p.reference}`;
 return {mode:"payment" as const, metadata:{relais_checkout:p.id,relais_mode:"pilot"},
  integration_identifier:"relais-vtc-pilot-fjtrmzqa",line_items:[{quantity:1,price_data:{currency:"eur",unit_amount:p.cents,product_data:{name:`Course Relais VTC · ${p.reference} · TEST`}}}],
  expires_at:p.expiresAt,success_url:`${returnUrl}&retour=1`,cancel_url:`${returnUrl}&annule=1`};
}
type Dict=Record<string,unknown>;
const obj=(x:unknown):Dict=>x&&typeof x==="object"&&!Array.isArray(x)?x as Dict:{};
export type PaymentEvent={attempt:string;sessionId:string;cents:number;state:"paid"|"failed"|"expired"};
export function readCheckoutEvent(raw:unknown):PaymentEvent|null{
 const event=obj(raw),session=obj(obj(event.data).object),metadata=obj(session.metadata);
 if(event.livemode!==false||session.livemode!==false||session.mode!=="payment"||session.currency!=="eur"||
  typeof session.id!=="string"||!/^cs_test_[A-Za-z0-9_]{1,250}$/.test(session.id)||metadata.relais_mode!=="pilot"||
  typeof metadata.relais_checkout!=="string"||!uuid.test(metadata.relais_checkout)||typeof session.amount_total!=="number"||
  !Number.isSafeInteger(session.amount_total)||session.amount_total<50||session.amount_total>1_000_000)return null;
 const state=event.type==="checkout.session.expired"&&session.payment_status==="unpaid"?"expired":
  event.type==="checkout.session.async_payment_failed"&&session.payment_status==="unpaid"?"failed":
  (event.type==="checkout.session.completed"||event.type==="checkout.session.async_payment_succeeded")&&session.payment_status==="paid"?"paid":null;
 return state?{attempt:metadata.relais_checkout,sessionId:session.id,cents:session.amount_total,state}:null;
}
