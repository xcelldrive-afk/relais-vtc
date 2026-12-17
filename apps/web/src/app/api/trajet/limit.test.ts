import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

const computeRoute = vi.fn().mockResolvedValue({ distanceM: 1, durationS: 1, source: "google" });
vi.mock("@/lib/route", async (orig) => ({ ...(await orig<typeof import("@/lib/route")>()), computeRoute: (...a: unknown[]) => computeRoute(...a) }));
const { GET } = await import("./route");

const req = () =>
  new NextRequest("http://localhost/api/trajet?fromLon=-1.54&fromLat=47.21&toLon=-1.60&toLat=47.15", { headers: { "x-forwarded-for": "203.0.113.77" } });

describe("GET /api/trajet : limite par visiteur", () => {
  it("au-delà de 30 calculs en 10 minutes : 429, plus d'appel à Google", async () => {
    for (let i = 0; i < 30; i++) expect((await GET(req())).status).toBe(200);
    const res = await GET(req());
    expect(res.status).toBe(429);
    expect(computeRoute).toHaveBeenCalledTimes(30);
  });
});
