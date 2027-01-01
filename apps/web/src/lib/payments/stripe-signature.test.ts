import {afterEach,expect,it,vi} from "vitest";
import Stripe from "stripe";
import {verifyPilotStripeEvent} from "./stripe-pilot";
import {readCheckoutEvent} from "./pilot-checkout";
const env={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"release/pilote-chauffeurs-v1",RELAIS_PILOT:"1",RELAIS_PILOT_CHECKOUT:"1",RELAIS_PILOT_STRIPE_RESTRICTED_KEY:"rk_test_"+"x".repeat(32),RELAIS_PILOT_STRIPE_WEBHOOK_SECRET:"whsec_"+"x".repeat(32),DATABASE_URL:"postgresql://fixture:fixture@ep-test.neon.tech/relais_pilote",RELAIS_PILOT_DB_HOST:"ep-test.neon.tech",RELAIS_PILOT_DB_NAME:"relais_pilote",RELAIS_PILOT_AUTH_URL:"https://ep-test.neonauth.neon.tech/dummy/auth",NEON_AUTH_BASE_URL:"https://ep-test.neonauth.neon.tech/dummy/auth",NEON_AUTH_COOKIE_SECRET:"a".repeat(32)};
afterEach(()=>vi.unstubAllEnvs());
it("vérifie réellement la signature SDK sans appel réseau et rejette le corps altéré",()=>{
 Object.entries(env).forEach(([key,value])=>vi.stubEnv(key,value));
 const stripe=new Stripe(env.RELAIS_PILOT_STRIPE_RESTRICTED_KEY);
 const payload=JSON.stringify({id:"evt_test",type:"checkout.session.completed",livemode:false,data:{object:{id:"cs_test_abc",metadata:{relais_checkout:"11111111-1111-4111-8111-111111111111",relais_mode:"pilot"},currency:"eur",amount_total:3825,mode:"payment",payment_status:"paid",livemode:false}}});
 const signature=stripe.webhooks.generateTestHeaderString({payload,secret:env.RELAIS_PILOT_STRIPE_WEBHOOK_SECRET});
 expect(readCheckoutEvent(verifyPilotStripeEvent(payload,signature))).toMatchObject({state:"paid",cents:3825});
 expect(()=>verifyPilotStripeEvent(payload.replace("3825","3826"),signature)).toThrow();
});
