import { beforeEach, expect, it, vi } from "vitest";
const who = vi.fn(), set = vi.fn(), stop = vi.fn();
vi.mock("@/lib/auth", () => ({ requireDriverId: () => who() }));
vi.mock("@/lib/live-ride", () => ({ setRidePosition: (...a: unknown[]) => set(...a), stopRidePosition: (...a: unknown[]) => stop(...a) }));
const { DELETE, POST } = await import("./route");
const ctx = { params: Promise.resolve({ id: "b1" }) };
const req = (type = "application/json") => new Request("https://x.test", { method: "POST", headers: { "content-type": type }, body: '{"lat":47,"lon":-1}' });
beforeEach(() => { vi.clearAllMocks(); who.mockResolvedValue("d1"); set.mockResolvedValue(true); });
it("l’ancienne écriture sans consentement est refusée", async () => { expect((await POST(req(), ctx)).status).toBe(410); expect(set).not.toHaveBeenCalled(); });
it("refuse sans session et hors JSON", async () => {
  who.mockRejectedValueOnce(new Error("x")); expect((await POST(req(), ctx)).status).toBe(401);
  expect((await POST(req("text/plain"), ctx)).status).toBe(415);
});
it("arrêt du partage", async () => { expect((await DELETE(req(), ctx)).status).toBe(200); expect(stop).toHaveBeenCalledWith("d1", "b1"); });
