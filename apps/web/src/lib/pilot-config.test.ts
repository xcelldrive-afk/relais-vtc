import { describe, expect, it } from "vitest";
import { assertDriverPilotConfig, isDriverPilot, PILOT_BRANCH } from "./pilot-config";

const env = {
  VERCEL_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: PILOT_BRANCH,
  DATABASE_URL: "postgresql://test:secret-test@ep-pilot-pooler.eu-central-1.aws.neon.tech/relais?sslmode=require",
  DATABASE_URL_UNPOOLED: "postgresql://test:secret-test@ep-pilot.eu-central-1.aws.neon.tech/relais?sslmode=require",
  NEON_AUTH_BASE_URL: "https://ep-pilot.neonauth.eu-central-1.aws.neon.tech/neondb/auth",
  NEON_AUTH_COOKIE_SECRET: "x".repeat(32),
  RELAIS_PILOT_DB_HOST: "ep-pilot.eu-central-1.aws.neon.tech",
  RELAIS_PILOT_DB_NAME: "relais",
  RELAIS_PILOT_AUTH_URL: "https://ep-pilot.neonauth.eu-central-1.aws.neon.tech/neondb/auth",
  RELAIS_PILOT_STORAGE_BUCKET: "relais-pilot-sandbox",
};

describe("sécurité de déploiement du pilote chauffeurs", () => {
  it("n'altère pas les branches et builds locaux qui ne sont pas le pilote", () => {
    expect(isDriverPilot({ VERCEL_ENV: "production" })).toBe(false);
    expect(() => assertDriverPilotConfig({ VERCEL_ENV: "production" })).not.toThrow();
  });

  it("autorise uniquement un aperçu utilisant la base et l’authentification isolées", () => {
    expect(isDriverPilot(env)).toBe(true);
    expect(() => assertDriverPilotConfig(env)).not.toThrow();
    expect(() => assertDriverPilotConfig({ ...env, VERCEL_ENV: "production" })).toThrow("VERCEL_ENV");
  });

  it.each(["web/pilote-reprendre-trajet", "integration/pilote-horaires-transport-gratuits", "ops/pilote-preparation-0064-0077", "ux/pilote-cockpit-chauffeur", "web/pilote-tableau-flotte", "web/pilote-suivi-creneaux-flotte", "web/pilote-propositions-flotte", "web/pilote-partage-vehicules", "web/pilote-gestionnaire-flotte", "web/pilote-equipes-flotte", "web/pilote-carnet-entretien", "web/pilote-validation-vehicules", "web/pilote-justificatifs-vehicules", "web/pilote-inventaire-vehicules", "web/pilote-commission-simulation", "web/pilote-suivi-paiements-admin", "web/pilote-reprise-paiement", "web/pilote-validation-paiement", "web/pilote-paiement-stripe", "integration/pilote-adresses-proximite", "ops/pilote-migration-0062-0063", "fix/pilote-connexion-email", "web/pilote-remplacement-devis", "web/pilote-accord-nouveau-prix", "ops/pilote-migration-0050-0061", "web/pilote-invitation-installation", "web/pilote-offre-selectionnee", "web/pilote-validation-proposition", "web/pilote-choix-passager", "web/pilote-comparaison-reseau", "ux/pilote-file-offres-chauffeur", "ux/pilote-suivi-premium", "ux/pilote-recu-verifie", "ux/pilote-reservation-guidee", "ux/pilote-experience-passager", "ux/pilote-contacts-directs", "ux/pilote-onboarding-premium", "web/pilote-demande-reseau", "web/pilote-historique-passager", "web/pilote-commission-dispatch", "web/pilote-telephone-client", "web/pilote-reservation-rattachee", "web/pilote-repertoire-client", "web/pilote-ajout-client", "web/pilote-commission-client", "ux/pilote-reference-reservation", "ux/pilote-reprise-passager", "qa/pilote-controle-admin", "qa/pilote-premiere-reservation", "fix/pilote-reprise-inscription", "fix/pilote-retours-auth", "ux/pilote-guidage-chauffeur", "ux/pilote-simulation-dispatch", "ux/pilote-dispatch-agenda", "qa/pilote-recette-web"])("bloque aussi le déploiement de %s sans configuration pilote", (ref) => {
    const branch = { VERCEL_GIT_COMMIT_REF: ref, VERCEL_ENV: "production" };
    expect(isDriverPilot(branch)).toBe(true);
    expect(() => assertDriverPilotConfig(branch)).toThrow("VERCEL_ENV");
  });

  it.each([
    [{ DATABASE_URL: "postgresql://test:secret-live@ep-other.eu-central-1.aws.neon.tech/relais" }, "DATABASE_URL"],
    [{ DATABASE_URL_UNPOOLED: "postgresql://test:secret-live@ep-other.eu-central-1.aws.neon.tech/relais" }, "DATABASE_URL_UNPOOLED"],
    [{ NEON_AUTH_BASE_URL: "https://ep-other.neonauth.eu-central-1.aws.neon.tech/neondb/auth" }, "NEON_AUTH_BASE_URL"],
    [{ NEON_AUTH_COOKIE_SECRET: "short" }, "NEON_AUTH_COOKIE_SECRET"],
    [{ RELAIS_PILOT_DB_HOST: "" }, "RELAIS_PILOT_DB_HOST"],
    [{ BREVO_API_KEY: "secret-live" }, "BREVO_API_KEY"],
    [{ CRON_SECRET: "secret-live" }, "CRON_SECRET"],
    [{ STRIPE_SECRET_KEY: "secret-live" }, "STRIPE_SECRET_KEY"],
    [{ RELAIS_PILOT_STRIPE_RESTRICTED_KEY: "rk_live_secret-live" }, "RELAIS_PILOT_STRIPE_RESTRICTED_KEY"],
    [{ RELAIS_PILOT_CHECKOUT: "1" }, "RELAIS_PILOT_STRIPE_RESTRICTED_KEY"],
    [{ NEON_STORAGE_SECRET_ACCESS_KEY: "secret-live", NEON_STORAGE_BUCKET: "real-client-files" }, "NEON_STORAGE_BUCKET"],
  ] as const)("refuse un réglage non prévu, sans exposer de secret (%s)", (override, key) => {
    const run = () => assertDriverPilotConfig({ ...env, ...override });
    expect(run).toThrow(key);
    try { run(); } catch (e) { expect(String(e)).not.toContain("secret-live"); }
  });
});
