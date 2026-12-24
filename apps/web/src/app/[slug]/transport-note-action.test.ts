import {afterEach,beforeEach,it,expect,vi} from "vitest";
import {readTransportReference} from "@/lib/transport-reference";
const mock=vi.hoisted(()=>({submit:vi.fn()}));
vi.mock("@/lib/db",()=>({sqlOwner:vi.fn()}));
vi.mock("next/headers",()=>({headers:async()=>new Headers()}));
vi.mock("@/lib/auth",()=>({getCurrentUser:vi.fn()}));
vi.mock("@/lib/client-links",()=>({passengerClientLink:vi.fn()}));
vi.mock("@/lib/public-booking",async orig=>({...await orig<typeof import("@/lib/public-booking")>(),submitPublicRequest:(...a:unknown[])=>mock.submit(...a)}));
const {submitRequestAction}=await import("./actions");
const ride={pickup:{label:"Aéroport fictif",lon:2.55,lat:49.01},dropoff:{label:"Paris fictif",lon:2.35,lat:48.86},pickupAt:"2026-12-25T01:00",passengers:1,luggage:0,options:{}};
function form(patch:Record<string,string>={}){
 const f=new FormData();for(const [k,v] of Object.entries({slug:"recette",requestId:"11111111-1111-4111-8111-111111111111",ride:JSON.stringify(ride),clientName:"Passager fictif",flight:"AF7501",transportArrivalDate:"2026-12-24",transportLocation:"CDG",transportDepartureDate:"2026-12-23",message:"Terminal à préciser",...patch}))f.set(k,v);
 return f;
}
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("RELAIS_PILOT","1");mock.submit.mockResolvedValue({reference:"RV-2612-000021",trackingToken:null});});
afterEach(()=>vi.unstubAllEnvs());
it("conserve la référence exacte en message et ne change ni horaire ni trajet",async()=>{
 const r=await submitRequestAction(null,form());expect(r).toHaveProperty("confirmationHref");
 const payload=mock.submit.mock.calls[0]?.[1];expect(payload).toMatchObject(ride);
 expect(readTransportReference(payload.message)).toMatchObject({kind:"flight",number:"AF7501",date:"2026-12-24",departureDate:"2026-12-23",location:"CDG"});
});
it("une précision partielle ne lance pas une réservation dégradée",async()=>{
 expect(await submitRequestAction(null,form({transportLocation:""}))).toHaveProperty("error");
 expect(mock.submit).not.toHaveBeenCalled();
});
