import {beforeEach,describe,expect,it,vi} from "vitest";
const h=vi.hoisted(()=>({auth:vi.fn(),begin:vi.fn(),update:vi.fn(),stop:vi.fn()}));
vi.mock("@/lib/auth",()=>({requireDriverId:h.auth}));
vi.mock("@/lib/orders/gps-presence",()=>({beginGps:h.begin,updateGps:h.update,stopGps:h.stop,validGpsFix:(x:unknown)=>x!==null&&typeof x==="object"&&"lat" in x,validGpsSession:(s:unknown)=>s==="fixture-session"}));
const {POST}=await import("./route");
const origin="https://relais.example";
const req=(body:unknown,o=origin)=>new Request(origin+"/api/dispatch/gps",{method:"POST",headers:{"content-type":"application/json",origin:o},body:JSON.stringify(body)});
beforeEach(()=>{vi.clearAllMocks();h.auth.mockResolvedValue("driver-a");h.begin.mockResolvedValue("fixture-session");h.update.mockResolvedValue(true);h.stop.mockResolvedValue(undefined);});
describe("API GPS privée",()=>{
 it("refuse la requête externe avant de vérifier ou modifier la session",async()=>{expect((await POST(req({action:"begin"},"https://other.example"))).status).toBe(403);expect(h.auth).not.toHaveBeenCalled();expect(h.begin).not.toHaveBeenCalled();});
 it("refuse sans compte chauffeur",async()=>{h.auth.mockRejectedValueOnce(Error("no"));expect((await POST(req({action:"begin"}))).status).toBe(401);expect(h.begin).not.toHaveBeenCalled();});
 it("crée uniquement la session du chauffeur authentifié",async()=>{expect(await (await POST(req({action:"begin",driverId:"driver-b"}))).json()).toEqual({session:"fixture-session"});expect(h.begin).toHaveBeenCalledWith("driver-a");});
 it("ne transmet jamais la position d'un utilisateur choisi par le navigateur",async()=>{const fix={lat:47,lon:-1};expect((await POST(req({action:"fix",session:"fixture-session",driverId:"driver-b",fix}))).status).toBe(200);expect(h.update).toHaveBeenCalledWith("driver-a","fixture-session",fix);});
 it("sur session révoquée refuse le point",async()=>{h.update.mockResolvedValueOnce(false);expect((await POST(req({action:"fix",session:"fixture-session",fix:{lat:47}}))).status).toBe(409);});
 it("révoque seulement la session authentifiée",async()=>{expect((await POST(req({action:"stop",session:"fixture-session",driverId:"driver-b"}))).status).toBe(200);expect(h.stop).toHaveBeenCalledWith("driver-a","fixture-session");});
 it("ne rend pas accessible de lecture des positions",async()=>{expect((await POST(req({action:"list",session:"fixture-session"}))).status).toBe(400);});
});