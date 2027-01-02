import { afterEach, describe, expect, it, vi } from "vitest";
import { computeRoute, inFrance } from "./route";

const gare = { lon: -1.5426, lat: 47.2175 };
const aeroport = { lon: -1.6078, lat: 47.1532 };

describe("computeRoute", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("sans clé Google : même estimation qu'avant", async () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "");
    await expect(computeRoute(gare, aeroport, vi.fn().mockRejectedValue(new Error("hors ligne")))).resolves.toEqual({ distanceM: 11288, durationS: 1083, source: "estimation" });
  });

  it("avec clé : itinéraire Google", async () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "cle");
    const fetchFn = vi.fn().mockResolvedValue(new Response(JSON.stringify({ routes: [{ distanceMeters: 12400, duration: "1440s" }] })));
    await expect(computeRoute(gare, aeroport, fetchFn)).resolves.toEqual({ distanceM: 12400, durationS: 1440, source: "google" });
  });

  it("erreur Google : estimation", async () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "cle");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchFn = vi.fn().mockResolvedValue(new Response("non", { status: 500 }));
    await expect(computeRoute(gare, aeroport, fetchFn)).resolves.toMatchObject({ source: "estimation", distanceM: 11288 });
  });

  it("privilégie la clé serveur dédiée et prévoit le trafic à l’heure de départ", async () => {
    vi.stubEnv("GOOGLE_ROUTES_API_KEY", " cle-routes ");
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "ancienne");
    const fetchFn = vi.fn().mockResolvedValue(new Response(JSON.stringify({ routes: [{ distanceMeters: 12400, duration: "1440.25s" }] })));
    const departureAt = new Date(Date.now() + 3_600_000);
    await expect(computeRoute(gare, aeroport, fetchFn, departureAt)).resolves.toEqual({ distanceM: 12400, durationS: 1441, source: "google" });
    const [url, init] = fetchFn.mock.calls[0]!;
    expect(url).toBe("https://routes.googleapis.com/directions/v2:computeRoutes");
    expect(init).toMatchObject({ method: "POST", cache: "no-store", headers: { "X-Goog-Api-Key": "cle-routes", "X-Goog-FieldMask": "routes.duration,routes.distanceMeters" }, signal: expect.any(AbortSignal) });
    expect(JSON.parse(init.body)).toMatchObject({ travelMode: "DRIVE", routingPreference: "TRAFFIC_AWARE", departureTime: departureAt.toISOString() });
  });

  it.each([{ distanceMeters: -3, duration: "12s" }, { distanceMeters: 12, duration: "invalide" }, { distanceMeters: 12, duration: "12" }])("repli pour réponse incohérente (%j), sans journaliser son contenu", async (route) => {
    vi.stubEnv("GOOGLE_ROUTES_API_KEY", "cle-routes");
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchFn = vi.fn().mockResolvedValue(new Response(JSON.stringify({ routes: [route], secret: "jeton-prive" })));
    await expect(computeRoute(gare, aeroport, fetchFn)).resolves.toMatchObject({ source: "estimation" });
    expect(JSON.stringify(logs.mock.calls)).not.toContain("jeton-prive");
  });

  it("réseau : replie sans afficher l’exception brute du fournisseur", async () => {
    vi.stubEnv("GOOGLE_ROUTES_API_KEY", "cle-routes");
    const logs = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(computeRoute(gare, aeroport, vi.fn().mockRejectedValue(new Error("clé et coordonnées privées")))).resolves.toMatchObject({ source: "estimation" });
    expect(JSON.stringify(logs.mock.calls)).not.toContain("clé et coordonnées privées");
  });

  it("n'envoie pas de date passée à Google", async () => {
    vi.stubEnv("GOOGLE_ROUTES_API_KEY", "cle-routes");
    const fetchFn = vi.fn().mockResolvedValue(new Response(JSON.stringify({ routes: [{ distanceMeters: 12000, duration: "1400s" }] })));
    await computeRoute(gare, aeroport, fetchFn, new Date("2000-01-01T10:00:00Z"));
    expect(JSON.parse(fetchFn.mock.calls[0]![1].body)).not.toHaveProperty("departureTime");
  });

  it("pilote préproduction : itinéraire IGN si Google non configuré",async()=>{
    vi.stubEnv("VERCEL_ENV","preview");vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("RELAIS_PILOT_IGN_ROUTES","1");
    vi.stubEnv("GOOGLE_ROUTES_API_KEY","");vi.stubEnv("GOOGLE_MAPS_API_KEY","");
    const fetchFn=vi.fn().mockResolvedValue(new Response(JSON.stringify({resource:"bdtopo-osrm",profile:"car",optimization:"fastest",distanceUnit:"meter",timeUnit:"second",distance:17206.5,duration:2070.3})));
    expect(await computeRoute(gare,aeroport,fetchFn)).toEqual({distanceM:17207,durationS:2071,source:"ign"});
    expect(fetchFn.mock.calls[0]?.[0]).toBe("https://data.geopf.fr/navigation/itineraire");
  });
  it("Google reste prioritaire ; erreur des deux fournisseurs = estimation",async()=>{
    vi.stubEnv("VERCEL_ENV","preview");vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("RELAIS_PILOT_IGN_ROUTES","1");vi.stubEnv("GOOGLE_ROUTES_API_KEY","cle");
    vi.spyOn(console,"error").mockImplementation(()=>{});
    const good=vi.fn().mockResolvedValue(new Response(JSON.stringify({routes:[{distanceMeters:12400,duration:"1440s"}]})));
    expect((await computeRoute(gare,aeroport,good)).source).toBe("google");expect(good).toHaveBeenCalledTimes(1);
    const bad=vi.fn().mockResolvedValue(new Response("{}",{status:429}));
    expect((await computeRoute(gare,aeroport,bad)).source).toBe("estimation");expect(bad).toHaveBeenCalledTimes(2);
  });
  it("partout, sans réglage : IGN avant toute estimation ; hors de France, jamais d’appel",async()=>{
    vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("GOOGLE_ROUTES_API_KEY","");vi.stubEnv("GOOGLE_MAPS_API_KEY","");
    vi.spyOn(console,"error").mockImplementation(()=>{});
    const fetchFn=vi.fn().mockRejectedValue(new Error("panne"));
    expect((await computeRoute(gare,aeroport,fetchFn)).source).toBe("estimation");expect(fetchFn).toHaveBeenCalledTimes(1);
    expect((await computeRoute(gare,{lon:13.4,lat:52.5},fetchFn)).source).toBe("estimation");expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("inFrance", () => {
    expect(inFrance(gare)).toBe(true);
    expect(inFrance({ lon: 13.4, lat: 52.5 })).toBe(false);
  });
});
