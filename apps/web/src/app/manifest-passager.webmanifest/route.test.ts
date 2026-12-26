import {afterEach,describe,expect,it,vi} from "vitest";
import {GET} from "./route";
afterEach(()=>vi.unstubAllEnvs());
describe("application installable du passager",()=>{
 it("manifeste de passager sans jeton ni espace chauffeur",async()=>{
  vi.stubEnv("RELAIS_PILOT","1");const r=GET();expect(r.status).toBe(200);expect(r.headers.get("content-type")).toContain("application/manifest+json");const m=await r.json();expect(m).toMatchObject({id:"/passager",start_url:"/passager",scope:"/",display:"standalone"});expect(m.icons.map((i:{sizes:string})=>i.sizes)).toContain("192x192");
 });
 it("hors pilote, ne publie pas de manifeste passager",()=>{vi.stubEnv("RELAIS_PILOT","");expect(GET().status).toBe(404);});
});
