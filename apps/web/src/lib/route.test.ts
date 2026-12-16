import { afterEach, describe, expect, it, vi } from "vitest";
import { computeRoute, inFrance } from "./route";

const gare = { lon: -1.5426, lat: 47.2175 };
const aeroport = { lon: -1.6078, lat: 47.1532 };

describe("computeRoute", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sans clé Google : même estimation qu'avant", async () => {
    vi.stubEnv("GOOGLE_MAPS_API_KEY", "");
    await expect(computeRoute(gare, aeroport)).resolves.toEqual({ distanceM: 11288, durationS: 1083, source: "estimation" });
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

  it("inFrance", () => {
    expect(inFrance(gare)).toBe(true);
    expect(inFrance({ lon: 13.4, lat: 52.5 })).toBe(false);
  });
});
