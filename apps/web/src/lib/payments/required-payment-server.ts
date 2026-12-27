import "server-only";
import {withUser} from "@/lib/db";
import {isDriverPilot} from "@/lib/pilot-config";
import {isPilotCheckoutEnabled} from "./pilot-checkout";
import {paymentStatus,type PaymentStatus} from "./required-payment";
export async function pilotPaymentStates(userId:string,refs:string[]):Promise<Record<string,PaymentStatus>>{
 if(!refs.length)return {};
 const fallback=(state:PaymentStatus)=>Object.fromEntries(refs.map(ref=>[ref,state]));
 // Le règlement en ligne n'existe que sur le pilote : ailleurs, il ne doit jamais bloquer un départ.
 if(!isDriverPilot(process.env))return fallback("not_required");
 try{
  const [rows]=await withUser(userId,sql=>[sql`SELECT reference,state FROM app.pilot_payment_states(${refs}::text[])`]);
  return {...fallback("unavailable"),...Object.fromEntries(rows.map(row=>[String(row.reference),paymentStatus(row.state)]))};
 }catch(e){
  if((e as {code?:string}).code==="42883"&&!isPilotCheckoutEnabled(process.env))return fallback("not_required");
  return fallback("unavailable");
 }
}
