import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const user=vi.fn(),link=vi.fn(),estimate=vi.fn();
vi.mock("@/lib/auth",()=>({getCurrentUser:()=>user()}));
vi.mock("@/lib/client-links",()=>({passengerClientLink:(id:string)=>link(id)}));
vi.mock("next/headers",()=>({headers:async()=>new Headers({"x-forwarded-for":"203.0.113.4"})}));
vi.mock("@/lib/public-booking",async orig=>({...await orig<typeof import("@/lib/public-booking")>(),estimatePublicRide:(...a:unknown[])=>estimate(...a)}));
const {estimateAction}=await import("./actions");
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>vi.unstubAllEnvs());
describe("estimation réseau authentifiée",()=>{
  it("sans compte rattaché : pas de contournement de disponibilité",async()=>{
    user.mockResolvedValue(null);
    expect(await estimateAction("fictif",{},true)).toMatchObject({error:expect.any(String)});
    expect(estimate).not.toHaveBeenCalled();
  });
  it("référent authentifié : utilise le mode réseau",async()=>{
    user.mockResolvedValue({id:"passenger",emailVerified:false,verifiedPhone:"+33600000001"});
    link.mockResolvedValue({slug:"fictif"});
    estimate.mockResolvedValue({totalCents:7000,lines:[],routeSource:"estimation"});
    expect(await estimateAction("fictif",{},true)).toMatchObject({totalCents:7000});
    expect(estimate).toHaveBeenCalledWith("fictif",{},undefined,true);
  });
});
