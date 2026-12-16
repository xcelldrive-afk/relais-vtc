import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@neon/auth/next/server", () => ({
  createNeonAuth: () => {
    throw new Error("créée trop tôt");
  },
}));

describe("route proxy /api/auth", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("se charge même sans variables Neon Auth (le build du site ne casse pas)", async () => {
    vi.stubEnv("NEON_AUTH_BASE_URL", "");
    vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "");
    await expect(import("./route")).resolves.toHaveProperty("POST");
  });
});
