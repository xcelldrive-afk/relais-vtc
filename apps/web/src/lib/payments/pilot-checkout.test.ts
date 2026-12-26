import {describe,expect,it} from "vitest";
import {checkoutPayload,readCheckoutEvent,isPilotCheckoutEnabled} from "./pilot-checkout";

const env={VERCEL_ENV:"preview",RELAIS_PILOT:"1",RELAIS_PILOT_CHECKOUT:"1",RELAIS_PILOT_STRIPE_RESTRICTED_KEY:"rk_test_"+"x".repeat(32),RELAIS_PILOT_STRIPE_WEBHOOK_SECRET:"whsec_"+"x".repeat(32)};
const id="11111111-1111-4111-8111-111111111111";
const session={id:"cs_test_abc",metadata:{relais_checkout:id,relais_mode:"pilot"},currency:"eur",amount_total:3825,mode:"payment",payment_status:"paid",livemode:false};
const event=(type:string,object:unknown)=>({id:"evt_test",type,livemode:false,data:{object}});

describe("paiement du pilote",()=>{
 it("refuse production, clé non restreinte, clé réelle et secret absent",()=>{
  expect(isPilotCheckoutEnabled(env)).toBe(true);
  expect(isPilotCheckoutEnabled({...env,VERCEL_ENV:"production"})).toBe(false);
  expect(isPilotCheckoutEnabled({...env,RELAIS_PILOT_STRIPE_RESTRICTED_KEY:"sk_test_"+"x".repeat(32)})).toBe(false);
  expect(isPilotCheckoutEnabled({...env,RELAIS_PILOT_STRIPE_RESTRICTED_KEY:"rk_live_"+"x".repeat(32)})).toBe(false);
  expect(isPilotCheckoutEnabled({...env,RELAIS_PILOT_STRIPE_WEBHOOK_SECRET:""})).toBe(false);
 });
 it("prépare le paiement TTC en centimes, sans PII ni moyen de paiement forcé",()=>{
  const payload=checkoutPayload({id,reference:"RV-2026-000001",cents:3825,expiresAt:1800000000,returnOrigin:"https://relais-test.vercel.app"});
  expect(payload).toMatchObject({mode:"payment",metadata:{relais_checkout:id,relais_mode:"pilot"},line_items:[{quantity:1,price_data:{currency:"eur",unit_amount:3825}}],expires_at:1800000000});
  expect(payload).not.toHaveProperty("payment_method_types");
  expect(JSON.stringify(payload)).not.toContain("example@");
  expect(payload.success_url).toBe("https://relais-test.vercel.app/passager/courses/paiement?reference=RV-2026-000001&retour=1");
 });
 it.each(["checkout.session.completed","checkout.session.async_payment_succeeded"])("reconnaît %s payé",type=>{
  expect(readCheckoutEvent(event(type,session))).toEqual({attempt:id,sessionId:session.id,cents:3825,state:"paid"});
 });
 it("ne valide ni événement live, impayé, montant incohérent, autre environnement ou métadonnées manquantes",()=>{
  expect(readCheckoutEvent({...event("checkout.session.completed",session),livemode:true})).toBeNull();
  expect(readCheckoutEvent(event("checkout.session.completed",{...session,payment_status:"unpaid"}))).toBeNull();
  expect(readCheckoutEvent(event("checkout.session.completed",{...session,currency:"usd"}))).toBeNull();
  expect(readCheckoutEvent(event("checkout.session.completed",{...session,amount_total:-1}))).toBeNull();
  expect(readCheckoutEvent(event("checkout.session.completed",{...session,id:"cs_live_abc"}))).toBeNull();
  expect(readCheckoutEvent(event("checkout.session.completed",{...session,metadata:{}}))).toBeNull();
 });
 it.each([["checkout.session.expired","expired"],["checkout.session.async_payment_failed","failed"]] as const)("ne confirme pas %s",(type,state)=>{
  expect(readCheckoutEvent(event(type,{...session,payment_status:"unpaid"}))).toMatchObject({state});
 });
});
