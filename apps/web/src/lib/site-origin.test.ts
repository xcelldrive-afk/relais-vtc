import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const values = new Map<string, string>();
vi.mock("next/headers", () => ({ headers: async () => ({ get: (name: string) => values.get(name) ?? null }) }));
const { siteOrigin } = await import("./site-origin");
beforeEach(() => {
  vi.stubEnv("RELAIS_PILOT", "1");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("VERCEL_GIT_COMMIT_REF", "release/pilote-chauffeurs-v1");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://relais-vtc.fr/");
  vi.stubEnv("VERCEL_URL", "relais-test-abc-goloire-cab.vercel.app");
  values.clear();
});
afterEach(() => vi.unstubAllEnvs());
describe("origine des liens de test", () => {
  it("ignore l'adresse de production éventuellement héritée par Preview", async () => {
    values.set("host", "relais-vtc.fr");
    expect(await siteOrigin()).toBe("https://relais-test-abc-goloire-cab.vercel.app");
  });
  it("refuse une URL Vercel non conforme plutôt que générer un lien réel", async () => {
    vi.stubEnv("VERCEL_URL", "relais-vtc.fr");
    await expect(siteOrigin()).rejects.toThrow(/origine/i);
  });
  it("autorise la recette locale sans adresse réelle", async () => {
    vi.stubEnv("VERCEL_URL", "");
    values.set("host", "127.0.0.1:39741"); values.set("x-forwarded-proto", "http");
    expect(await siteOrigin()).toBe("http://127.0.0.1:39741");
  });
  it("hors pilote conserve le domaine configuré", async () => {
    vi.stubEnv("RELAIS_PILOT", "0"); vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    expect(await siteOrigin()).toBe("https://relais-vtc.fr");
  });
});
