import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
const run=vi.hoisted(()=>vi.fn());vi.mock("@/lib/orders/qa-dispatch-server",()=>({runGpsExercise:run}));
import {qaPilotFixture} from "@/lib/orders/qa-env.fixture";
const {POST}=await import("./route");
const secret="x".repeat(32);
const req=(token="")=>new Request("https://example.test/api/cron/dispatch-tests",{method:"POST",headers:{authorization:"Bearer "+token}});
beforeEach(()=>{vi.clearAllMocks();for(const [key,value] of Object.entries(qaPilotFixture))vi.stubEnv(key,value);vi.stubEnv("RELAIS_QA_DRIVER_IDS","11111111-1111-1111-1111-111111111111");vi.stubEnv("RELAIS_QA_FROM",new Date(Date.now()-60000).toISOString());vi.stubEnv("RELAIS_QA_UNTIL",new Date(Date.now()+60000).toISOString());vi.stubEnv("RELAIS_QA_DISPATCH_SECRET",secret);run.mockResolvedValue({slot:1,devices:1,expoAccepted:1});});
afterEach(()=>vi.unstubAllEnvs());
describe("Déclenchement exercice",()=>{
 it("refuse en production même avec secret et fenêtre valides",async()=>{vi.stubEnv("VERCEL_ENV","production");expect((await POST(req(secret))).status).toBe(503);expect(run).not.toHaveBeenCalled();});
 it("sans configuration ferme l'accès",async()=>{vi.stubEnv("RELAIS_QA_DRIVER_IDS","");expect((await POST(req(secret))).status).toBe(503);expect(run).not.toHaveBeenCalled();});
 it("sans jeton valide ne déclenche aucun envoi",async()=>{expect((await POST(req("bad"))).status).toBe(401);expect(run).not.toHaveBeenCalled();});
 it("avec secret dédié et fenêtre active renvoie uniquement des compteurs",async()=>{expect(await (await POST(req(secret))).json()).toEqual({ok:true,slot:1,devices:1,expoAccepted:1});expect(run).toHaveBeenCalledTimes(1);});
});
