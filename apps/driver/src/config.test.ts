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
it("la version chauffeurs n'ouvre que relais-vtc.fr",async()=>{
  vi.stubEnv("EAS_BUILD","true");vi.stubEnv("EAS_BUILD_PROFILE","chauffeurs");vi.stubEnv("EXPO_PUBLIC_RELAIS_URL","https://relais-vtc-mobile-pilote-goloire-cab.vercel.app");
  await expect(import("../app.config")).rejects.toThrow("doit ouvrir https://relais-vtc.fr");
  vi.resetModules();vi.stubEnv("EXPO_PUBLIC_RELAIS_URL","https://relais-vtc.fr");
  expect((await import("../app.config")).default.version).toBe("0.4.2");
});


const pilotUrl="https://relais-vtc-mobile-pilote-goloire-cab.vercel.app";
function isolatedBuild(url=pilotUrl) {
  vi.stubEnv("EAS_BUILD","true");
  vi.stubEnv("EAS_BUILD_PROFILE","pilote-isole");
  vi.stubEnv("RELAIS_APP_VARIANT","pilote-isole");
  vi.stubEnv("EXPO_PUBLIC_RELAIS_URL",url);
}
it("le profil pilote isolé possède sa propre identité installable, même à la résolution locale EAS",async()=>{
  vi.stubEnv("EAS_BUILD","");
  vi.stubEnv("RELAIS_APP_VARIANT","pilote-isole");
  vi.stubEnv("EXPO_PUBLIC_RELAIS_URL",pilotUrl);
  vi.stubEnv("GOOGLE_SERVICES_JSON","/ancienne-configuration-commerciale.json");
  vi.stubEnv("RELAIS_PILOT_GOOGLE_SERVICES_JSON","");
  const {default:config}=await import("../app.config");
  expect(config.name).toBe("Relais VTC Pilote");
  expect(config.android?.package).toBe("fr.xcell.relaisvtc.pilote");
  expect(config.ios?.bundleIdentifier).toBe("fr.xcell.relaisvtc.pilote");
  expect(config.android?.googleServicesFile).toBeUndefined();
  expect(config.platforms).toEqual(["android"]);
});
it("un build isolé refuse un hôte commercial",async()=>{
  isolatedBuild("https://relais-vtc.fr");
  await expect(import("../app.config")).rejects.toThrow("Adresse mobile du pilote à configurer");
});
it("un build isolé ne peut pas récupérer la configuration Firebase commerciale par défaut",async()=>{
  isolatedBuild();
  vi.stubEnv("GOOGLE_SERVICES_JSON","/commercial.json");
  vi.stubEnv("RELAIS_PILOT_GOOGLE_SERVICES_JSON","");
  await expect(import("../app.config")).rejects.toThrow("Configuration Firebase du pilote isolé requise");
});
it("la variante isolée est refusée par le profil commercial",async()=>{
  isolatedBuild("https://relais-vtc.fr");
  vi.stubEnv("EAS_BUILD_PROFILE","chauffeurs");
  await expect(import("../app.config")).rejects.toThrow("Variante pilote isolée réservée");
});
it("un build distant pilote-isole sans variante explicite est refusé",async()=>{
  isolatedBuild();
  vi.stubEnv("RELAIS_APP_VARIANT","");
  await expect(import("../app.config")).rejects.toThrow("Variante pilote isolée requise");
});


it("le build distant isolé utilise exclusivement le fichier Firebase dédié",async()=>{
  isolatedBuild();
  vi.stubEnv("GOOGLE_SERVICES_JSON","/commercial.json");
  vi.stubEnv("RELAIS_PILOT_GOOGLE_SERVICES_JSON","/pilote-fictif.json");
  const {default:config}=await import("../app.config");
  expect(config.android?.package).toBe("fr.xcell.relaisvtc.pilote");
  expect(config.android?.googleServicesFile).toBe("/pilote-fictif.json");
});
