import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
const h=vi.hoisted(()=>({update:vi.fn(),stop:vi.fn(),valid:vi.fn()}));
vi.mock("@/lib/orders/gps-presence",()=>({updateGps:h.update,stopGps:h.stop,validGpsFix:h.valid}));
import {createGpsToken} from "@/lib/gps-token";
import {createPositionToken} from "@/lib/position-token";
const {POST,DELETE}=await import("./route");
const driver="11111111-1111-1111-1111-111111111111",session="22222222-2222-2222-2222-222222222222",booking="33333333-3333-3333-3333-333333333333";
const url="https://relais.example/api/dispatch/gps/native";
const req=(token:string,method="POST",body:unknown={lat:47.2,lon:-1.55,driverId:"another-driver"})=>new Request(url,{method,headers:{"content-type":"application/json",authorization:"Bearer "+token},...(method==="POST"?{body:JSON.stringify(body)}:{})});
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("NEON_AUTH_COOKIE_SECRET","x".repeat(40));vi.stubEnv("RELAIS_QA_DRIVER_IDS",driver);vi.stubEnv("RELAIS_QA_FROM",new Date(Date.now()-60000).toISOString());vi.stubEnv("RELAIS_QA_UNTIL",new Date(Date.now()+60000).toISOString());vi.stubEnv("RELAIS_QA_DISPATCH_SECRET","x".repeat(32));h.update.mockResolvedValue(true);h.stop.mockResolvedValue(undefined);h.valid.mockReturnValue(true);});
afterEach(()=>vi.unstubAllEnvs());
describe("Handler GPS natif privé",()=>{
 it("une forme Bearer n'est pas une authentification",async()=>{for(const t of ["abc.def",createGpsToken(driver,session,0)!,createPositionToken(driver,booking,session)!])expect((await POST(req(t))).status).toBe(401);expect(h.update).not.toHaveBeenCalled();expect(h.stop).not.toHaveBeenCalled();});
 it("le handler utilise exclusivement les claims signés",async()=>{expect((await POST(req(createGpsToken(driver,session)!))).status).toBe(200);expect(h.update).toHaveBeenCalledWith(driver,session,{lat:47.2,lon:-1.55,driverId:"another-driver"});});
 it("hors créneau ou liste autorisée, révoque la session et refuse le point",async()=>{vi.stubEnv("RELAIS_QA_DRIVER_IDS",booking);expect((await POST(req(createGpsToken(driver,session)!))).status).toBe(409);expect(h.stop).toHaveBeenCalledWith(driver,session);expect(h.update).not.toHaveBeenCalled();});
 it("refuse un point invalide et ne persiste pas une session révoquée",async()=>{h.valid.mockReturnValueOnce(false);expect((await POST(req(createGpsToken(driver,session)!))).status).toBe(400);expect(h.update).not.toHaveBeenCalled();h.update.mockResolvedValueOnce(false);expect((await POST(req(createGpsToken(driver,session)!))).status).toBe(409);});
 it("l'arrêt reste possible pour le seul jeton signé, hors créneau",async()=>{vi.stubEnv("RELAIS_QA_DRIVER_IDS",booking);expect((await DELETE(req("abc.def","DELETE"))).status).toBe(401);expect(h.stop).not.toHaveBeenCalled();expect((await DELETE(req(createGpsToken(driver,session)!,"DELETE"))).status).toBe(200);expect(h.stop).toHaveBeenCalledWith(driver,session);});
});
