import {isPilotCheckoutEnabled,readCheckoutEvent} from "@/lib/payments/pilot-checkout";
import {verifyPilotStripeEvent} from "@/lib/payments/stripe-pilot";
import {applyPaymentEvent} from "@/lib/payments/passenger-payment";

export const runtime="nodejs";
export async function POST(request:Request){
 if(!isPilotCheckoutEnabled(process.env))return new Response(null,{status:404});
 const signature=request.headers.get("stripe-signature");if(!signature||signature.length>2048)return new Response(null,{status:400});
 let event:unknown;
 try{
  const body=await request.text();if(body.length>300_000)return new Response(null,{status:413});
  event=verifyPilotStripeEvent(body,signature);
 }catch{return new Response(null,{status:400});}
 const parsed=readCheckoutEvent(event);
 if(!parsed)return new Response(null,{status:200});
 try{await applyPaymentEvent(parsed);return new Response(null,{status:200});}
 catch{return new Response(null,{status:503});} // Stripe peut rejouer, aucune donnée du webhook n'est journalisée.
}
