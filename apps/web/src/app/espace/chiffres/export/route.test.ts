import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {createFakeDb} from "@/test-utils/fake-db";
const db=createFakeDb(), auth={id:"11111111-1111-1111-1111-111111111111" as string|null,failed:false};
vi.mock("@/lib/db",()=>({withUser:(...a:Parameters<typeof db.withUser>)=>db.withUser(...a)}));
vi.mock("@/lib/auth",()=>{
 class NotSignedInError extends Error{}
 class NoDriverProfileError extends Error{}
 return {NotSignedInError,NoDriverProfileError,requireDriverId:async()=>{if(auth.failed)throw Error("lecture auth impossible");if(!auth.id)throw new NotSignedInError();return auth.id;}};
});
const {GET}=await import("./route");
beforeEach(()=>{db.reset();auth.failed=false;auth.id="11111111-1111-1111-1111-111111111111";vi.stubEnv("RELAIS_PILOT","1");});
afterEach(()=>vi.unstubAllEnvs());
it("export interdit hors pilote ou sans chauffeur authentifié",async()=>{
 vi.stubEnv("RELAIS_PILOT","0");
 expect((await GET()).status).toBe(404);
 vi.stubEnv("RELAIS_PILOT","1");auth.id=null;
 expect((await GET()).status).toBe(401);expect(db.calls).toHaveLength(0);
});
it("export privé de la seule session, 12 lignes et aucun contact",async()=>{
 db.replies.push([[],[],[]]);
 const r=await GET();expect(r.status).toBe(200);expect(r.headers.get("cache-control")).toBe("private, no-store");
 expect(r.headers.get("x-content-type-options")).toBe("nosniff");
 expect(r.headers.get("content-disposition")).toMatch(/relais-vtc-revenus-test-\d{4}-\d{2}\.csv/);
 const text=await r.text();expect(text.trim().split("\r\n")).toHaveLength(13);
 expect(text).not.toContain(auth.id);expect(db.calls[0]?.userId).toBe(auth.id);
});
it("indisponibilité : 503 et pas de fichier vide trompeur",async()=>{
 db.replies.push(new Error("lecture impossible"));
 const r=await GET();expect(r.status).toBe(503);expect(r.headers.get("content-disposition")).toBeNull();
});

it("service de session indisponible : 503 plutôt que fausse déconnexion",async()=>{
 auth.failed=true;
 expect((await GET()).status).toBe(503);
 expect(db.calls).toHaveLength(0);
});
