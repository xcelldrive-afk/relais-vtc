import {beforeEach,expect,it,vi} from "vitest";
const h=vi.hoisted(()=>({withUser:vi.fn(),sqlOwner:vi.fn(),checkout:vi.fn()}));
vi.mock("@/lib/db",()=>({withUser:h.withUser,sqlOwner:h.sqlOwner}));
vi.mock("./stripe-pilot",()=>({stripeCheckout:h.checkout}));
vi.mock("./pilot-checkout",async(load)=>({...await load<object>(),isPilotCheckoutEnabled:()=>true}));
vi.mock("../pilot-config",()=>({assertDriverPilotConfig:()=>{},isDriverPilot:()=>true}));
import {openPassengerCheckout} from "./passenger-payment";
const origin="https://relais-test-goloire-cab.vercel.app",ref="RV-2026-000001",snapshot="a".repeat(64),id="11111111-1111-4111-8111-111111111111";
beforeEach(()=>{vi.clearAllMocks();});
it("refuse de transmettre une session au mauvais domaine même si le dossier a été préparé",async()=>{
 h.withUser.mockResolvedValue([[{data:{id,reference:ref,cents:3825,returnOrigin:"https://autre-projet.vercel.app",expiresAt:1800000000,sessionId:null}}]]);
 expect(await openPassengerCheckout(id,ref,snapshot,3825,origin)).toBeNull();
 expect(h.checkout).not.toHaveBeenCalled();expect(h.sqlOwner).not.toHaveBeenCalled();
});
it("refuse un montant ou dossier différent du récapitulatif confirmé",async()=>{
 h.withUser.mockResolvedValue([[{data:{id,reference:ref,cents:3826,returnOrigin:origin,expiresAt:1800000000,sessionId:null}}]]);
 expect(await openPassengerCheckout(id,ref,snapshot,3825,origin)).toBeNull();expect(h.checkout).not.toHaveBeenCalled();
});
