import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
import {lastMonths} from "@/lib/stats";
const db=createFakeDb(),D="11111111-1111-4111-8111-111111111111",auth={id:D as string|null,failed:false};
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
vi.mock("@/lib/auth",()=>{
 class NotSignedInError extends Error{}
 class NoDriverProfileError extends Error{}
 return {NotSignedInError,NoDriverProfileError,requireDriverId:async()=>{if(auth.failed)throw Error("offline");if(!auth.id)throw new NotSignedInError();return auth.id;}};
});
const {GET}=await import("./route");
const request=(query="")=>new Request("https://pilot.example.test/espace/chiffres/plateformes/export"+query);
const fixture={platform:"sixt_ride",completed:"1",open:"2",cancelled:"0",no_show:"0",missing_amount:"0",net_cents:"3755",platform_ref:"SECRET-REF",passenger_name:"Secret Passager"};
beforeEach(()=>{db.reset();auth.id=D;auth.failed=false;vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>vi.unstubAllEnvs());
it("hors pilote, sans session, ou service de session indisponible : aucun export",async()=>{
 vi.stubEnv("RELAIS_PILOT","0");expect((await GET(request())).status).toBe(404);
 vi.stubEnv("RELAIS_PILOT","1");auth.id=null;expect((await GET(request())).status).toBe(401);
 auth.failed=true;expect((await GET(request())).status).toBe(503);expect(db.calls).toHaveLength(0);
});
it("mois dupliqué, vide ou hors période : erreur avant lecture",async()=>{
 const m=lastMonths().at(-1)!;
 for(const q of ["?mois=1900-01","?mois=","?mois="+m+"&mois="+m])expect((await GET(request(q))).status).toBe(400);
 expect(db.calls).toHaveLength(0);
});
it("seule session, mois demandé, CSV privé sans coordonnées",async()=>{
 const m=lastMonths()[0]!;
 db.replies.push([[fixture]]);
 const response=await GET(request("?mois="+m+"&driverId=autre"));
 expect(response.status).toBe(200);
 expect(response.headers.get("cache-control")).toBe("private, no-store");
 expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
 expect(response.headers.get("content-disposition")).toContain("relais-vtc-plateformes-"+m+".csv");
 const csv=await response.text();
 expect(csv).toContain(m+";SIXT ride;1;2;0;0;0;37,55");
 expect(csv).not.toContain("SECRET-REF");expect(csv).not.toContain("Secret Passager");
 expect(db.calls[0]?.userId).toBe(D);
});
it("absence de montant explicitement signalée dans le fichier",async()=>{
 db.replies.push([[{...fixture,missing_amount:"1",net_cents:"0"}]]);
 const response=await GET(request());expect(response.status).toBe(200);
 expect(await response.text()).toContain("TOTAL;1;2;0;0;1;INCOMPLET");
});
it("panne sans fichier trompeur",async()=>{
 db.replies.push(new Error("offline"));const r=await GET(request());
 expect(r.status).toBe(503);expect(r.headers.get("content-disposition")).toBeNull();
});
