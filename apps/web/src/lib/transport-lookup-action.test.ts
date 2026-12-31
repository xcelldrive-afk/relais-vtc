import {afterEach,beforeEach,it,expect,vi} from "vitest";
import {parseTransportQuery} from "./transport-reference";
const mock=vi.hoisted(()=>({driver:vi.fn(),lookup:vi.fn()}));
vi.mock("@/lib/auth",()=>({requireDriverId:mock.driver}));
vi.mock("@/lib/transport-arrival",()=>({parseTransportQuery,lookupTransportArrival:mock.lookup}));
const query={kind:"flight",number:"AF7501",date:"2026-12-25",location:"CDG"};
beforeEach(()=>{vi.clearAllMocks();vi.resetModules();vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("VERCEL_ENV","preview");mock.driver.mockResolvedValue("driver-fictif");mock.lookup.mockResolvedValue({status:"found",provider:"flightbyte",scheduled:"2026-12-25T10:00",estimated:null,actual:null,quality:"scheduled",transportStatus:null});});
afterEach(()=>{vi.unstubAllEnvs();vi.restoreAllMocks();});
it("une nouvelle consultation du cache ne rajeunit pas l'heure de lecture de la source",async()=>{
 const now=vi.spyOn(Date,"now").mockReturnValue(Date.parse("2026-12-24T10:00:00Z"));
 const {transportLookupAction}=await import("./transport-lookup-action");
 const first=await transportLookupAction(query);
 expect(first).toHaveProperty("checkedAt","2026-12-24T10:00:00.000Z");
 now.mockReturnValue(Date.parse("2026-12-24T10:01:00Z"));
 expect(await transportLookupAction(query)).toEqual(first);
 expect(mock.lookup).toHaveBeenCalledTimes(1);
});
it("ne consulte pas sans lieu ni identification et ne fournit pas de fausse date de consultation",async()=>{
 const {transportLookupAction}=await import("./transport-lookup-action");
 expect(await transportLookupAction({...query,location:""})).toMatchObject({status:"invalid"});
 mock.driver.mockRejectedValueOnce(Error("noauth"));
 expect(await transportLookupAction(query)).toMatchObject({status:"disabled"});
 expect(mock.lookup).not.toHaveBeenCalled();
});
it("sur la vraie version : trains pour un chauffeur connecté, jamais les vols ni un visiteur",async()=>{
 vi.stubEnv("RELAIS_PILOT","");vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("RELAIS_APP_COMPLETE","1");
 const {transportLookupAction}=await import("./transport-lookup-action"),train={kind:"train",number:"8911",date:"2026-12-25",location:"87481002"};
 expect(await transportLookupAction(query)).toMatchObject({status:"disabled"});
 mock.driver.mockRejectedValueOnce(Error("noauth"));
 expect(await transportLookupAction(train)).toMatchObject({status:"disabled"});
 expect(mock.lookup).not.toHaveBeenCalled();
 expect(await transportLookupAction(train)).toMatchObject({status:"found"});
 expect(mock.lookup).toHaveBeenCalledTimes(1);
});
