import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const who = vi.fn(), booking = vi.fn(), begin = vi.fn();
vi.mock("@/lib/auth", () => ({ requireDriverId: () => who() }));
vi.mock("@/lib/bookings/list", () => ({ getBooking: (...a: unknown[]) => booking(...a) }));
vi.mock("@/lib/live-ride", () => ({ LIVE_STATUSES: new Set(["en_route", "arrived", "on_board"]), beginRidePosition: (...a: unknown[]) => begin(...a) }));
const { POST } = await import("./route");
const { readPositionToken } = await import("@/lib/position-token");
const D = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222", S = "33333333-3333-3333-3333-333333333333";
const ask = () => POST(new Request("https://x.test", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }), { params: Promise.resolve({ id: B }) });
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "s".repeat(40)); who.mockResolvedValue(D); booking.mockResolvedValue({ id: B, assignedToMe: true, status: "en_route" }); begin.mockResolvedValue(S); });
afterEach(() => vi.unstubAllEnvs());
it("donne un jeton au chauffeur qui roule", async () => { const r = await ask(); expect(readPositionToken(((await r.json()) as { token: string }).token)).toEqual({ driverId: D, bookingId: B, sessionId: S }); });
it("refuse hors course, pour un autre chauffeur et sans session", async () => {
  booking.mockResolvedValue({ id: B, assignedToMe: true, status: "accepted" }); expect((await ask()).status).toBe(409);
  booking.mockResolvedValue({ id: B, assignedToMe: false, status: "en_route" }); expect((await ask()).status).toBe(409);
  booking.mockResolvedValue(null); expect((await ask()).status).toBe(409);
  who.mockRejectedValue(new Error("x")); expect((await ask()).status).toBe(401);
});

it("refuse si le consentement atomique est refusé",async()=>{begin.mockResolvedValue(null);expect((await ask()).status).toBe(409);});
