/** Garde-fou du pilote : une préversion ne reçoit jamais les paramètres réels par défaut. */
export const PILOT_BRANCH = "release/pilote-chauffeurs-v1";
type Env = Record<string, string | undefined>;
const clean = (v?: string) => v?.trim() ?? "";

export function isDriverPilot(env: Env): boolean {
  return env.VERCEL_GIT_COMMIT_REF === PILOT_BRANCH
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-ruban-relais"
    || env.VERCEL_GIT_COMMIT_REF === "ops/pilote-preparation-0078-0079"
    || env.VERCEL_GIT_COMMIT_REF === "fix/pilote-parcours-securises"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-navigation-mobile"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-adresses-consentement"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-suivi-transport"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-controle-paiements"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-dispatch-priorites"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-suivi-entreprises"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-suivi-assistance"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-echeances-flotte"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-suivi-partages"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-suivi-devis-chauffeur"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-revenus-registre"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-portefeuille-client"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-agenda-engagements"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-priorites-chauffeur"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-justificatifs-passager"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-gestion-reservation"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-comparateur-propositions"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-cockpit-passager"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-reprendre-trajet"
    || env.VERCEL_GIT_COMMIT_REF === "integration/pilote-horaires-transport-gratuits"
    || env.VERCEL_GIT_COMMIT_REF === "ops/pilote-preparation-0064-0077"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-cockpit-chauffeur"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-tableau-flotte"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-suivi-creneaux-flotte"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-propositions-flotte"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-partage-vehicules"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-gestionnaire-flotte"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-equipes-flotte"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-carnet-entretien"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-validation-vehicules"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-justificatifs-vehicules"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-inventaire-vehicules"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-commission-simulation"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-suivi-paiements-admin"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-reprise-paiement"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-validation-paiement"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-paiement-stripe"
    || env.VERCEL_GIT_COMMIT_REF === "integration/pilote-adresses-proximite"
    || env.VERCEL_GIT_COMMIT_REF === "fix/pilote-retours-auth"
    || env.VERCEL_GIT_COMMIT_REF === "fix/pilote-reprise-inscription"
    || env.VERCEL_GIT_COMMIT_REF === "qa/pilote-premiere-reservation"
    || env.VERCEL_GIT_COMMIT_REF === "qa/pilote-controle-admin"
    || env.VERCEL_GIT_COMMIT_REF === "ops/pilote-migration-0062-0063"
    || env.VERCEL_GIT_COMMIT_REF === "fix/pilote-connexion-email"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-remplacement-devis"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-accord-nouveau-prix"
    || env.VERCEL_GIT_COMMIT_REF === "ops/pilote-migration-0050-0061"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-invitation-installation"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-offre-selectionnee"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-validation-proposition"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-choix-passager"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-comparaison-reseau"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-file-offres-chauffeur"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-suivi-premium"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-recu-verifie"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-reservation-guidee"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-experience-passager"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-contacts-directs"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-onboarding-premium"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-demande-reseau"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-historique-passager"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-commission-dispatch"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-telephone-client"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-reservation-rattachee"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-repertoire-client"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-ajout-client"
    || env.VERCEL_GIT_COMMIT_REF === "web/pilote-commission-client"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-reference-reservation"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-reprise-passager"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-premiere-course"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-guidage-chauffeur"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-simulation-dispatch"
    || env.VERCEL_GIT_COMMIT_REF === "ux/pilote-dispatch-agenda"
    || env.VERCEL_GIT_COMMIT_REF === "qa/pilote-recette-web"
    || env.RELAIS_PILOT === "1";
}

function url(value: string) {
  try { return new URL(value); } catch { return null; }
}

/** Origine TLS sans identifiants, port dédié, chemin, requête ni fragment. */
export function storageEndpointOrigin(value: string | undefined): string | null {
  const endpoint = url(clean(value));
  if (!endpoint || endpoint.protocol !== "https:" || !endpoint.hostname || endpoint.username || endpoint.password
      || endpoint.port || endpoint.href !== endpoint.origin + "/") return null;
  return endpoint.origin;
}

const NEON_STORAGE_HOST = /^br-[a-z0-9-]+\.storage\.c-\d+\.([a-z0-9-]+)\.aws\.neon\.tech$/;
export const PILOT_PRIVATE_BUCKET = "relais-vtc-pilote-prive";
export const PILOT_STORAGE_BRANCH = "br-green-forest-bh9hcpew";

/** Les seules valeurs retournées sont les noms de réglages en erreur. Jamais de clé. */
export function pilotStorageErrors(env: Env): string[] {
  const problems: string[] = [];
  if (!clean(env.RELAIS_PILOT_STORAGE_BUCKET) || clean(env.NEON_STORAGE_BUCKET) !== clean(env.RELAIS_PILOT_STORAGE_BUCKET)) problems.push("NEON_STORAGE_BUCKET");
  const actual = storageEndpointOrigin(env.NEON_STORAGE_ENDPOINT);
  const expected = storageEndpointOrigin(env.RELAIS_PILOT_STORAGE_ENDPOINT);
  const match = actual ? new URL(actual).hostname.match(NEON_STORAGE_HOST) : null;
  if (!actual || !expected || actual !== expected || !match) problems.push("NEON_STORAGE_ENDPOINT");
  if (!match || clean(env.NEON_STORAGE_REGION) !== match[1]) problems.push("NEON_STORAGE_REGION");
  for (const key of ["RELAIS_PILOT_STORAGE_ACCESS_KEY_ID", "RELAIS_PILOT_STORAGE_SECRET_ACCESS_KEY"] as const) {
    if (!clean(env[key])) problems.push(key);
  }
  // Un secret générique hérité ne doit jamais pouvoir authentifier le client pilote.
  for (const key of ["NEON_STORAGE_ACCESS_KEY_ID", "NEON_STORAGE_SECRET_ACCESS_KEY"] as const) {
    if (clean(env[key])) problems.push(key);
  }
  return problems;
}

export function productionUsesPilotStorage(env: Env): boolean {
  const origin = storageEndpointOrigin(env.NEON_STORAGE_ENDPOINT);
  return clean(env.NEON_STORAGE_BUCKET) === PILOT_PRIVATE_BUCKET ||
    (!!origin && new URL(origin).hostname.startsWith(PILOT_STORAGE_BRANCH + ".storage."));
}

const withoutPooler = (host: string) => host.toLowerCase().replace(/-pooler(?=\.)/, "");

/**
 * Appli complète : interface et fonctions actuelles. Toujours sur le pilote ; ailleurs, seulement quand la vraie version
 * est prête (toutes les migrations appliquées) et ouverte par RELAIS_APP_COMPLETE=1.
 * isDriverPilot reste réservé à l'environnement de test : bandeau, règlements simulés, clés, protections.
 */
export function hasFullApp(env: Env): boolean {
  return isDriverPilot(env) || env.RELAIS_APP_COMPLETE === "1";
}

/** Site ouvert au public : le bandeau « Version de test » disparaît. Jamais sur le pilote ni sur une préversion. */
export function isSiteOpen(env: Env): boolean {
  return env.VERCEL_ENV === "production" && !isDriverPilot(env) && hasFullApp(env) && env.RELAIS_SITE_OUVERT === "1";
}

export function assertDriverPilotConfig(env: Env) {
  if (!isDriverPilot(env)) return;
  const errors: string[] = [];
  if (env.VERCEL_ENV !== "preview") errors.push("VERCEL_ENV");

  const expectedDb = withoutPooler(clean(env.RELAIS_PILOT_DB_HOST));
  const expectedName = clean(env.RELAIS_PILOT_DB_NAME);
  const expectedAuth = url(clean(env.RELAIS_PILOT_AUTH_URL));
  if (!/^ep-[a-z0-9-]+(?:\.[a-z0-9-]+)*\.neon\.tech$/.test(expectedDb)) errors.push("RELAIS_PILOT_DB_HOST");
  if (!expectedName) errors.push("RELAIS_PILOT_DB_NAME");
  if (!expectedAuth || expectedAuth.protocol !== "https:" || !expectedAuth.hostname.endsWith(".neon.tech")
      || !!expectedAuth.username || !!expectedAuth.password || !!expectedAuth.search || !!expectedAuth.hash) {
    errors.push("RELAIS_PILOT_AUTH_URL");
  }

  for (const key of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"] as const) {
    const candidate = clean(env[key]);
    if (key === "DATABASE_URL_UNPOOLED" && !candidate) continue;
    const db = url(candidate);
    if (!db || !["postgres:", "postgresql:"].includes(db.protocol)
        || withoutPooler(db.hostname) !== expectedDb || db.pathname !== `/${encodeURIComponent(expectedName)}`) {
      errors.push(key);
    }
  }

  const auth = url(clean(env.NEON_AUTH_BASE_URL));
  if (!auth || auth.href.replace(/\/$/, "") !== expectedAuth?.href.replace(/\/$/, "")) errors.push("NEON_AUTH_BASE_URL");
  if (clean(env.NEON_AUTH_COOKIE_SECRET).length < 32) errors.push("NEON_AUTH_COOKIE_SECRET");

  for (const key of ["BREVO_API_KEY", "CRON_SECRET", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"] as const) {
    if (clean(env[key])) errors.push(key);
  }

  const checkout = env.RELAIS_PILOT_CHECKOUT === "1";
  const stripeKey = clean(env.RELAIS_PILOT_STRIPE_RESTRICTED_KEY);
  const webhook = clean(env.RELAIS_PILOT_STRIPE_WEBHOOK_SECRET);
  if ((checkout || stripeKey) && !/^rk_test_[A-Za-z0-9_]{20,}$/.test(stripeKey)) errors.push("RELAIS_PILOT_STRIPE_RESTRICTED_KEY");
  if ((checkout || webhook) && !/^whsec_[A-Za-z0-9_]{20,}$/.test(webhook)) errors.push("RELAIS_PILOT_STRIPE_WEBHOOK_SECRET");

  if (["NEON_STORAGE_ACCESS_KEY_ID", "NEON_STORAGE_SECRET_ACCESS_KEY", "RELAIS_PILOT_STORAGE_ACCESS_KEY_ID", "RELAIS_PILOT_STORAGE_SECRET_ACCESS_KEY"].some(key => clean(env[key]))) {
    errors.push(...pilotStorageErrors(env));
  }

  if (errors.length) throw new Error(`Préversion chauffeurs bloquée : configuration à vérifier (${errors.join(", ")}).`);
}

/** Le fournisseur SMS doit être activé séparément sur la branche Auth pilote. */
export function isPilotPhoneAuthEnabled(env: Env): boolean { return isDriverPilot(env) && env.RELAIS_PILOT_PHONE_AUTH === "1"; }

/** Activé seulement après configuration du fournisseur de liens sur Auth pilote. */
export function isPilotMagicLinkEnabled(env: Env): boolean { return isDriverPilot(env) && env.RELAIS_PILOT_MAGIC_LINK === "1"; }

/** Historique autonome (migration 0084) : à activer à part sur le pilote, compris dans l'appli complète. */
export function isAccountBookingEnabled(env: Env): boolean {
  if (!isDriverPilot(env)) return hasFullApp(env);
  return env.VERCEL_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === PILOT_BRANCH && env.RELAIS_PILOT_ACCOUNT_BOOKING === "1";
}

// Recette GPS 0.4.2 (0125–0126) : branch release/pilote-chauffeurs-v1, base relais_pilote exclusivement.
