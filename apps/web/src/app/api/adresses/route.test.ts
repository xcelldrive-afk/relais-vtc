import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";
import { setListForTests } from "@/lib/addresses/places";

beforeAll(() => setListForTests("")); afterAll(() => setListForTests(null));

const request = () => new NextRequest("https://exemple.invalid/api/adresses?q=Gare%20de%20Nantes");

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it("utilise l'IGN sans mise en cache des adresses ni attente indéfinie", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json({ features: [
    { geometry: { coordinates: [-1.54, 47.21] }, properties: { label: "Gare de Nantes", _type: "poi" } },
    { geometry: { coordinates: [-1.54, 47.21] }, properties: { label: "Gare de Nantes", _type: "poi" } },
  ] }));
  vi.stubGlobal("fetch", fetcher);
  const response = await GET(request());
  const [url, options] = fetcher.mock.calls[0]!;
  expect(url.hostname).toBe("data.geopf.fr");
  expect(options).toMatchObject({ cache: "no-store", signal: expect.any(AbortSignal) });
  expect(await response.json()).toMatchObject({ places: [{ label: "Gare de Nantes", kind: "poi" }] });
});

it("n'inclut pas le détail privé du fournisseur dans les journaux ou la réponse", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("requête avec adresse privée")));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const res = await GET(new NextRequest("https://exemple.invalid/api/adresses?q=12%20rue%20Exemple"));
  expect(res.status).toBe(502);
  expect(log.mock.calls.flat().map(String).join(" ")).not.toContain("adresse privée");
  expect(await res.text()).not.toContain("adresse privée");
});

it("ordonne les résultats IGN parmi ceux retournés du plus proche au plus éloigné", async () => {
  vi.stubEnv("GOOGLE_PLACES_API_KEY", "");
  const fetcher = vi.fn().mockResolvedValue(Response.json({features:[
    {geometry:{coordinates:[2.35,48.85]},properties:{label:"Rue de Paris"}},
    {geometry:{coordinates:[-1.54,47.21]},properties:{label:"Rue de Nantes"}},
    {geometry:{coordinates:[999,99]},properties:{label:"Impossible"}},
  ]}));
  vi.stubGlobal("fetch",fetcher);
  const {POST}=await import("./route");
  const res=await POST(new NextRequest("https://exemple.invalid/api/adresses",{method:"POST",body:JSON.stringify({q:"Rue de",origin:{lat:47.21,lon:-1.54}})}));
  const data=await res.json();
  expect(data.places.map((p:{label:string})=>p.label)).toEqual(["Rue de Nantes","Rue de Paris"]);
  expect(fetcher.mock.calls.map((c)=>c[0].searchParams.get("lat"))).toEqual([null,"47.21"]);
  expect(res.headers.get("cache-control")).toContain("no-store");
});

it("utilise Google Places avec biais et distance, sans mettre la clé dans l'URL",async()=>{
  vi.stubEnv("GOOGLE_PLACES_API_KEY","cle-test");vi.stubEnv("RELAIS_GOOGLE_PLACES_ENABLED","1");
  const fetcher=vi.fn().mockResolvedValue(Response.json({suggestions:[
    {placePrediction:{placeId:"far",text:{text:"Gare éloignée"},distanceMeters:9000}},
    {placePrediction:{placeId:"near",text:{text:"Gare proche"},distanceMeters:500}},
  ]}));vi.stubGlobal("fetch",fetcher);
  const {POST}=await import("./route");
  const res=await POST(new NextRequest("https://exemple.invalid/api/adresses",{method:"POST",body:JSON.stringify({q:"Gare",origin:{lat:47.21,lon:-1.54},sessionToken:"d2f0bf78-c32b-4d19-90fe-7c7b4ccb6704"})}));
  const [url,opts]=fetcher.mock.calls[0]!;
  expect(url).toBe("https://places.googleapis.com/v1/places:autocomplete");
  expect(opts.headers["X-Goog-Api-Key"]).toBe("cle-test");
  expect(JSON.parse(opts.body)).toMatchObject({origin:{latitude:47.21,longitude:-1.54},locationBias:{circle:{center:{latitude:47.21,longitude:-1.54}}},includedRegionCodes:["fr"],sessionToken:"d2f0bf78-c32b-4d19-90fe-7c7b4ccb6704"});
  expect((await res.json()).places.map((p:{label:string})=>p.label)).toEqual(["Gare proche","Gare éloignée"]);
});

it("ignore une position invalide sans la transmettre et retombe sur IGN si Google échoue",async()=>{
  vi.stubEnv("GOOGLE_PLACES_API_KEY","cle-test");vi.stubEnv("RELAIS_GOOGLE_PLACES_ENABLED","1");
  const fetcher=vi.fn().mockResolvedValueOnce(new Response("erreur privée",{status:403})).mockResolvedValueOnce(Response.json({features:[]}));vi.stubGlobal("fetch",fetcher);
  const {POST}=await import("./route");
  const res=await POST(new NextRequest("https://exemple.invalid/api/adresses",{method:"POST",body:JSON.stringify({q:"Rue Exemple",origin:{lat:999,lon:123},sessionToken:"d2f0bf78-c32b-4d19-90fe-7c7b4ccb6704"})}));
  expect(res.status).toBe(200);
  expect(JSON.parse(fetcher.mock.calls[0]![1].body).origin).toBeUndefined();
  expect(fetcher.mock.calls[1]![0].searchParams.has("lat")).toBe(false);
});

it("ne récupère les détails que pour le lieu choisi avec le jeton de la session",async()=>{
  vi.stubEnv("GOOGLE_PLACES_API_KEY","cle-test");vi.stubEnv("RELAIS_GOOGLE_PLACES_ENABLED","1");
  const fetcher=vi.fn().mockResolvedValue(Response.json({formattedAddress:"Gare de Nantes",location:{latitude:47.21,longitude:-1.54},types:["train_station"]}));vi.stubGlobal("fetch",fetcher);
  const {PUT}=await import("./route");
  const res=await PUT(new NextRequest("https://exemple.invalid/api/adresses",{method:"PUT",body:JSON.stringify({placeId:"ChIJ_test",sessionToken:"d2f0bf78-c32b-4d19-90fe-7c7b4ccb6704"})}));
  expect((await res.json()).place).toEqual({label:"Gare de Nantes",lat:47.21,lon:-1.54,kind:"poi"});
  expect(fetcher.mock.calls[0]![0].hostname).toBe("places.googleapis.com");expect(fetcher.mock.calls[0]![0].searchParams.get("sessionToken")).toBe("d2f0bf78-c32b-4d19-90fe-7c7b4ccb6704");
});
it("clé seule ne déclenche pas d'appel Places; sélection non autorisée rejetée",async()=>{
  vi.stubEnv("GOOGLE_PLACES_API_KEY","cle-test");vi.stubEnv("RELAIS_GOOGLE_PLACES_ENABLED","0");
  const fetcher=vi.fn().mockResolvedValue(Response.json({features:[]}));vi.stubGlobal("fetch",fetcher);
  const {POST,PUT}=await import("./route");
  await POST(new NextRequest("https://exemple.invalid/api/adresses",{method:"POST",body:JSON.stringify({q:"Rue Exemple",sessionToken:"abc"})}));
  expect(fetcher.mock.calls[0]![0].hostname).toBe("data.geopf.fr");
  expect((await PUT(new NextRequest("https://exemple.invalid/api/adresses",{method:"PUT",body:JSON.stringify({placeId:"ChIJ_test",sessionToken:"abc"})}))).status).toBe(400);
  expect(fetcher).toHaveBeenCalledTimes(1);
});
