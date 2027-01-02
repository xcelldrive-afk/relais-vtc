import {afterEach,it,expect,vi} from "vitest";
import {NextRequest} from "next/server";
import {POST} from "./route";
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();});
const req=(data:unknown)=>new NextRequest("https://exemple.invalid/api/adresses",{method:"POST",body:JSON.stringify(data),headers:{"x-forwarded-for":"203.0.113.8"}});
it("une position précise est arrondie avant l'appel IGN et absente du résultat",async()=>{
 vi.stubEnv("RELAIS_GOOGLE_PLACES_ENABLED","0");
 const fetcher=vi.fn().mockImplementation(async()=>Response.json({features:[{geometry:{coordinates:[-1.54,47.21]},properties:{label:"Rue fictive"}}]}));
 vi.stubGlobal("fetch",fetcher);
 const res=await POST(req({q:"Rue fictive",origin:{lat:47.212987,lon:-1.543891}}));
 const url=fetcher.mock.calls.map(c=>c[0] as URL).find(u=>u.searchParams.has("lat"))!;
 expect(url.searchParams.get("lat")).toBe("47.213");expect(url.searchParams.get("lon")).toBe("-1.544");
 const data=await res.json();expect(data).not.toHaveProperty("origin");expect(data.places[0]).toHaveProperty("distanceMeters");
 expect(res.headers.get("cache-control")).toBe("private, no-store");
});
it("une recherche sans proximité n'envoie ni position ni distance",async()=>{
 vi.stubEnv("RELAIS_GOOGLE_PLACES_ENABLED","0");
 const fetcher=vi.fn().mockImplementation(async()=>Response.json({features:[{geometry:{coordinates:[-1.54,47.21]},properties:{label:"Rue fictive"}}]}));
 vi.stubGlobal("fetch",fetcher);
 const res=await POST(req({q:"Rue fictive"}));
 const url=fetcher.mock.calls[0]?.[0] as URL;expect(url.searchParams.has("lat")).toBe(false);expect(url.searchParams.has("lon")).toBe(false);
 expect((await res.json()).places[0]).not.toHaveProperty("distanceMeters");
});
it("l'autre lieu du trajet classe les rues, sans distance affichée",async()=>{
 vi.stubEnv("RELAIS_GOOGLE_PLACES_ENABLED","0");
 const fetcher=vi.fn().mockImplementation(async()=>Response.json({features:[{geometry:{coordinates:[5.03,47.31]},properties:{label:"12 Rue Crebillon 21000 Dijon"}},{geometry:{coordinates:[-1.56,47.21]},properties:{label:"12 Rue Crébillon 44000 Nantes"}}]}));
 vi.stubGlobal("fetch",fetcher);
 const data=await (await POST(req({q:"12 rue crebillon",near:{lat:47.150734,lon:-1.611136}}))).json();
 expect(data.places.map((p:{label:string})=>p.label)).toEqual(["12 Rue Crébillon 44000 Nantes","12 Rue Crebillon 21000 Dijon"]);
 expect(data.places[0]).not.toHaveProperty("distanceMeters");
});
it("une gare écrite sans sa ville n'appelle aucun service",async()=>{
 const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
 const data=await (await POST(req({q:"gare",near:{lat:48.85,lon:2.35}}))).json();
 expect(data.places[0].label).toContain("Paris");expect(fetcher).not.toHaveBeenCalled();
});
