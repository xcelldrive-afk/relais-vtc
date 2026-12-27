import {afterEach,it,expect,vi} from "vitest";
import {NextRequest} from "next/server";
import {POST} from "./route";
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks();});
const req=(data:unknown)=>new NextRequest("https://exemple.invalid/api/adresses",{method:"POST",body:JSON.stringify(data),headers:{"x-forwarded-for":"203.0.113.8"}});
it("une position précise est arrondie avant l'appel IGN et absente du résultat",async()=>{
 vi.stubEnv("RELAIS_GOOGLE_PLACES_ENABLED","0");
 const fetcher=vi.fn().mockResolvedValue(Response.json({features:[{geometry:{coordinates:[-1.54,47.21]},properties:{label:"Gare fictive"}}]}));
 vi.stubGlobal("fetch",fetcher);
 const res=await POST(req({q:"Gare",origin:{lat:47.212987,lon:-1.543891}}));
 const url=fetcher.mock.calls[0]?.[0] as URL;
 expect(url.searchParams.get("lat")).toBe("47.213");expect(url.searchParams.get("lon")).toBe("-1.544");
 const data=await res.json();expect(data).not.toHaveProperty("origin");expect(data.places[0]).toHaveProperty("distanceMeters");
 expect(res.headers.get("cache-control")).toBe("private, no-store");
});
it("une recherche sans proximité n'envoie ni position ni distance",async()=>{
 vi.stubEnv("RELAIS_GOOGLE_PLACES_ENABLED","0");
 const fetcher=vi.fn().mockResolvedValue(Response.json({features:[{geometry:{coordinates:[-1.54,47.21]},properties:{label:"Gare fictive"}}]}));
 vi.stubGlobal("fetch",fetcher);
 const res=await POST(req({q:"Gare"}));
 const url=fetcher.mock.calls[0]?.[0] as URL;expect(url.searchParams.has("lat")).toBe(false);expect(url.searchParams.has("lon")).toBe(false);
 expect((await res.json()).places[0]).not.toHaveProperty("distanceMeters");
});
