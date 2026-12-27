import { afterEach, beforeEach, expect, it, vi } from "vitest";

const requireDriverId = vi.fn();
const unreadCount = vi.fn();
vi.mock("@/lib/auth", async orig => ({ ...(await orig<typeof import("@/lib/auth")>()), requireDriverId: () => requireDriverId() }));
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({}) }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
vi.mock("@/lib/notifications", () => ({ unreadCount: (...args: unknown[]) => unreadCount(...args) }));
const { GET } = await import("./route");
const { NotSignedInError, SessionUnavailableError } = await import("@/lib/auth");
beforeEach(() => {
  vi.stubEnv("RELAIS_PILOT", "1");
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllEnvs());
it("une session indisponible ne fabrique pas un compteur à zéro", async () => {
  requireDriverId.mockRejectedValue(new SessionUnavailableError());
  const res = await GET();
  expect(res.status).toBe(503);
  expect(await res.json()).not.toHaveProperty("count");
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(unreadCount).not.toHaveBeenCalled();
});
it("une lecture compteur en échec ne prétend pas que le compte est vide", async () => {
  requireDriverId.mockResolvedValue("d1");
  unreadCount.mockRejectedValue(new Error("lecture privée de test"));
  const res = await GET();
  expect(res.status).toBe(503);
  expect(await res.json()).not.toHaveProperty("count");
});
it("sans session authentifiée, aucune lecture", async () => {
  requireDriverId.mockRejectedValue(new NotSignedInError());
  expect((await GET()).status).toBe(401);
  expect(unreadCount).not.toHaveBeenCalled();
});
