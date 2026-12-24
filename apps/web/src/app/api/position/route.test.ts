import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const set = vi.fn();
vi.mock("@/lib/live-ride", () => ({ setRidePosition: (...a: unknown[]) => set(...a) }));
const { createPositionToken } = await import("@/lib/position-token");
const { POST } = await import("./route");
const D = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
const send = (token: string, body: unknown = { lat: 47, lon: -1, driverId: B }) => POST(new Request("https://x.test", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) }));
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "s".repeat(40)); set.mockResolvedValue(true); });
afterEach(() => vi.unstubAllEnvs());

it("la course vient du jeton, jamais du corps du message", async () => { expect((await send(createPositionToken(D, B)!)).status).toBe(200); expect(set).toHaveBeenCalledWith(D, B, { lat: 47, lon: -1 }); });
it("sans jeton valable, la base n'est pas interrogée", async () => { expect((await send("a.b")).status).toBe(401); expect(set).not.toHaveBeenCalled(); });
it("course finie : 409, l'appli s'arrête. Panne : 503, elle réessaie", async () => {
  set.mockResolvedValue(false); expect((await send(createPositionToken(D, B)!)).status).toBe(409);
  set.mockRejectedValue(new Error("x")); expect((await send(createPositionToken(D, B)!)).status).toBe(503);
  expect((await send(createPositionToken(D, B)!, { lat: "47" })).status).toBe(400);
});
