import { afterEach, expect, it, vi } from "vitest";

// Une valeur publique Expo est incorporée dans le bundle de l'application.
// Ne jamais accepter de construire avec un secret partagé de protection Vercel.
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it("refuse une configuration de build comportant un secret global Vercel", async () => {
  vi.stubEnv("EXPO_PUBLIC_VERCEL_BYPASS", "test-fictif-sans-secret");
  await expect(import("../app.config")).rejects.toThrow("EXPO_PUBLIC_VERCEL_BYPASS interdit");
});

it("accepte une configuration sans secret global Vercel", async () => {
  vi.stubEnv("EXPO_PUBLIC_VERCEL_BYPASS", "");
  const { default: config } = await import("../app.config");
  expect(config.android?.package).toBe("fr.xcell.relaisvtc");
});
