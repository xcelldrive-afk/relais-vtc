import { afterEach, describe, expect, it, vi } from "vitest";

const createNeonAuth = vi.fn((config: unknown) => ({ config }));
vi.mock("@neon/auth/next/server", () => ({ createNeonAuth }));

describe("getAuth", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    createNeonAuth.mockClear();
  });

  it("lève une erreur claire si NEON_AUTH_BASE_URL manque", async () => {
    vi.stubEnv("NEON_AUTH_BASE_URL", "");
    vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "x".repeat(32));
    const { getAuth } = await import("./neon-auth");
    expect(() => getAuth()).toThrow(/NEON_AUTH_BASE_URL/);
  });

  it("lève une erreur claire si le secret fait moins de 32 caractères", async () => {
    vi.stubEnv("NEON_AUTH_BASE_URL", "https://auth.example/relais/auth");
    vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "court");
    const { getAuth } = await import("./neon-auth");
    expect(() => getAuth()).toThrow(/NEON_AUTH_COOKIE_SECRET/);
  });

  it("crée l'instance une seule fois", async () => {
    vi.stubEnv("NEON_AUTH_BASE_URL", "https://auth.example/relais/auth");
    vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "x".repeat(32));
    const { getAuth } = await import("./neon-auth");
    expect(getAuth()).toBe(getAuth());
    expect(createNeonAuth).toHaveBeenCalledTimes(1);
    expect(createNeonAuth.mock.calls[0]![0]).toMatchObject({
      baseUrl: "https://auth.example/relais/auth",
      cookies: { secret: "x".repeat(32) },
    });
  });
});
