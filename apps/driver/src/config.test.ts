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

it("un build distant pilote refuse les URL incorrectes ou non configurées",async()=>{
  vi.stubEnv("EAS_BUILD","true");vi.stubEnv("EAS_BUILD_PROFILE","pilote");vi.stubEnv("EXPO_PUBLIC_RELAIS_URL","https://production.example.test");
  await expect(import("../app.config")).rejects.toThrow("Adresse mobile du pilote à configurer");
});
it("le build distant accepte seulement l’hôte pilote dédié",async()=>{
  vi.stubEnv("EAS_BUILD","true");vi.stubEnv("EAS_BUILD_PROFILE","pilote");vi.stubEnv("EXPO_PUBLIC_RELAIS_URL","https://relais-vtc-mobile-pilote-goloire-cab.vercel.app");
  const {default:config}=await import("../app.config");expect(config.android?.package).toBe("fr.xcell.relaisvtc");
});
