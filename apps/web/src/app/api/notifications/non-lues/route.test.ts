import { beforeEach, describe, expect, it, vi } from "vitest";

const requireDriverId = vi.fn();
vi.mock("@/lib/auth", async (orig) => ({
  ...(await orig<typeof import("@/lib/auth")>()),
  requireDriverId: () => requireDriverId(),
}));
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({}) }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const unreadCount = vi.fn();
vi.mock("@/lib/notifications", () => ({ unreadCount: (...a: unknown[]) => unreadCount(...a) }));

const { GET } = await import("./route");
const { NotSignedInError } = await import("@/lib/auth");

beforeEach(() => vi.clearAllMocks());

describe("GET /api/notifications/non-lues", () => {
  it("connecté : nombre de non lues, jamais mis en cache", async () => {
    requireDriverId.mockResolvedValue("d1");
    unreadCount.mockResolvedValue(3);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 3 });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(unreadCount).toHaveBeenCalledWith("d1");
  });

  it("pas connecté : 401, aucune requête", async () => {
    requireDriverId.mockRejectedValue(new NotSignedInError());
    const res = await GET();
    expect(res.status).toBe(401);
    expect(unreadCount).not.toHaveBeenCalled();
  });
});
