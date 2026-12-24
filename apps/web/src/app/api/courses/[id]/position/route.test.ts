import { beforeEach, expect, it, vi } from "vitest";
const who = vi.fn(), set = vi.fn(), stop = vi.fn();
vi.mock("@/lib/auth", () => ({ requireDriverId: () => who() }));
vi.mock("@/lib/live-ride", () => ({ setRidePosition: (...a: unknown[]) => set(...a), stopRidePosition: (...a: unknown[]) => stop(...a) }));
const { DELETE, POST } = await import("./route");
const ctx = { params: Promise.resolve({ id: "b1" }) };
const req = (type = "application/json") => new Request("https://x.test", { method: "POST", headers: { "content-type": type }, body: '{"lat":47,"lon":-1}' });
beforeEach(() => { vi.clearAllMocks(); who.mockResolvedValue("d1"); set.mockResolvedValue(true); });
it("transmet la position du chauffeur connecté", async () => { expect((await POST(req(), ctx)).status).toBe(200); expect(set).toHaveBeenCalledWith("d1", "b1", { lat: 47, lon: -1 }); });
it("refuse sans session, hors JSON et hors course", async () => {
  who.mockRejectedValueOnce(new Error("x")); expect((await POST(req(), ctx)).status).toBe(401);
  expect((await POST(req("text/plain"), ctx)).status).toBe(415);
  set.mockResolvedValue(false); expect((await POST(req(), ctx)).status).toBe(409);
});
it("arrêt du partage", async () => { expect((await DELETE(req(), ctx)).status).toBe(200); expect(stop).toHaveBeenCalledWith("d1", "b1"); });
