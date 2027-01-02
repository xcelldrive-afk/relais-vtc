import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const {enabled,verify,apply}=vi.hoisted(()=>({enabled:vi.fn(),verify:vi.fn(),apply:vi.fn()}));
vi.mock("@/lib/payments/pilot-checkout",async()=>({...(await vi.importActual<typeof import("@/lib/payments/pilot-checkout")>("@/lib/payments/pilot-checkout")),isPilotCheckoutEnabled:enabled}));
vi.mock("@/lib/payments/stripe-pilot",()=>({verifyPilotStripeEvent:verify}));
vi.mock("@/lib/payments/passenger-payment",()=>({applyPaymentEvent:apply}));
import {POST} from "./route";
const id="11111111-1111-4111-8111-111111111111";
const event={type:"checkout.session.completed",livemode:false,data:{object:{id:"cs_test_abc",metadata:{relais_checkout:id,relais_mode:"pilot"},currency:"eur",amount_total:3825,mode:"payment",payment_status:"paid",livemode:false}}};
const request=(signature?:string)=>new Request("https://relais-test.vercel.app/api/stripe/pilote",{method:"POST",body:"RAW PAYLOAD",headers:signature?{"stripe-signature":signature}:{}});
beforeEach(()=>{enabled.mockReturnValue(true);verify.mockReturnValue(event);apply.mockResolvedValue("paid");});
afterEach(()=>vi.resetAllMocks());
describe("webhook Stripe pilote",()=>{
 it("ne reçoit rien si désactivé",async()=>{enabled.mockReturnValue(false);expect((await POST(request("ok"))).status).toBe(404);expect(verify).not.toHaveBeenCalled();});
 it("refuse signature absente ou invalide sans déclencher le traitement",async()=>{expect((await POST(request())).status).toBe(400);verify.mockImplementation(()=>{throw Error("secret");});expect((await POST(request("bad"))).status).toBe(400);expect(apply).not.toHaveBeenCalled();});
 it("vérifie corps brut, puis enregistre uniquement le règlement de test",async()=>{expect((await POST(request("ok"))).status).toBe(200);expect(verify).toHaveBeenCalledWith("RAW PAYLOAD","ok");expect(apply).toHaveBeenCalledWith({attempt:id,sessionId:"cs_test_abc",cents:3825,state:"paid"});});
 it("n'écrit pas pour événement live ou montant non payé",async()=>{verify.mockReturnValue({...event,livemode:true});await POST(request("ok"));verify.mockReturnValue({...event,data:{object:{...event.data.object,payment_status:"unpaid"}}});await POST(request("ok"));expect(apply).not.toHaveBeenCalled();});
 it("permet à Stripe de rejouer si écriture DB impossible",async()=>{apply.mockRejectedValue(Error("DB"));expect((await POST(request("ok"))).status).toBe(503);});
});
