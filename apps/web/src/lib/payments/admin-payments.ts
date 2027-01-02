import "server-only";
import {withUser} from "@/lib/db";
import {paymentStatus,type PaymentStatus} from "./required-payment";
export const paymentViews=["all","waiting","attention","paid"] as const;
export type PaymentView=typeof paymentViews[number];
export const PAYMENT_PAGE_SIZE=30;
export function parsePaymentView(v:unknown):PaymentView{return typeof v==="string"&&paymentViews.includes(v as PaymentView)?v as PaymentView:"all";}
export function parsePaymentPage(v:unknown){return typeof v==="string"&&/^[1-9][0-9]{0,3}$/.test(v)?Number(v):1;}
export function parsePaymentRef(v:unknown){if(typeof v!=="string"||v.length>32)return null;const ref=v.trim().toUpperCase();return /^RV-\d{4}-\d{6}$/.test(ref)?ref:null;}
type Attempt={number:number;state:PaymentStatus;cents:number;createdAt:Date;expiresAt:Date;paidAt:Date|null;localExpired:boolean};
type Item={reference:string;pickupAt:Date;state:PaymentStatus;bookingStatus:string;priceCents:number|null;attempts:Attempt[]};
export type AdminPaymentData={counts:Record<PaymentView,number>;validatedCents:number;matched:number;policyEnabled:boolean;items:Item[]};
type RawAttempt={number:number;state:unknown;cents:number;created_at:string;expires_at:string;paid_at:string|null;local_expired:boolean};
type RawItem={reference:string;pickup_at:string;state:unknown;booking_status:string;price_cents:number|null;attempts:RawAttempt[]};
type Raw={counts:Record<PaymentView,number>;validated_cents:number;matched:number;policy_enabled:boolean;items:RawItem[]};
function nonnegative(v:unknown):number{if(typeof v!=="number"||!Number.isSafeInteger(v)||v<0)throw Error("Règlements indisponibles");return v;}
function date(v:string){const d=new Date(v);if(!Number.isFinite(d.getTime()))throw Error("Règlements indisponibles");return d;}
export async function adminPayments(admin:string,view:PaymentView,page:number,ref:string|null):Promise<AdminPaymentData>{
 const [rows]=await withUser(admin,sql=>[sql`SELECT app.admin_pilot_payments(${parsePaymentView(view)},${parsePaymentPage(String(page))}::int,${parsePaymentRef(ref)}) AS data`]);
 const r=rows[0]?.data as Raw|undefined;
 if(!r||!Array.isArray(r.items)||!r.counts||typeof r.policy_enabled!=="boolean")throw Error("Règlements indisponibles");
 return {counts:{all:nonnegative(r.counts.all),waiting:nonnegative(r.counts.waiting),attention:nonnegative(r.counts.attention),paid:nonnegative(r.counts.paid)},
  validatedCents:nonnegative(r.validated_cents),matched:nonnegative(r.matched),policyEnabled:r.policy_enabled,
  items:r.items.map(i=>({reference:parsePaymentRef(i.reference)??"Référence indisponible",pickupAt:date(i.pickup_at),state:paymentStatus(i.state),bookingStatus:String(i.booking_status),priceCents:i.price_cents===null?null:nonnegative(i.price_cents),
    attempts:i.attempts.map(a=>({number:nonnegative(a.number),state:paymentStatus(a.state),cents:nonnegative(a.cents),createdAt:date(a.created_at),expiresAt:date(a.expires_at),paidAt:a.paid_at?date(a.paid_at):null,localExpired:a.local_expired===true}))}))};
}
