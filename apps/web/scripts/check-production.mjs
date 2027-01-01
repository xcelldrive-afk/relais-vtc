import { pathToFileURL } from "node:url";

// Réglages nécessaires avant d'ouvrir le site au public. Affiche des noms de réglages, jamais une valeur. Aucune requête réseau.
const text = (env, k) => env[k]?.trim() ?? "";
const all = (...keys) => (env) => keys.filter((k) => !text(env, k));

const commercialDb = (value) => {
  try {
    const uri = new URL(value);
    const db = decodeURIComponent(uri.pathname).replace(/^\//, "");
    return ["postgres:","postgresql:"].includes(uri.protocol) && !!uri.hostname && !!db && !db.includes("/") && db.toLowerCase() !== "relais_pilote";
  } catch { return false; }
};
const storageEndpoint = (value) => {
  try {
    const uri = new URL(value);
    return uri.protocol === "https:" && !!uri.hostname && !uri.username && !uri.password &&
      !uri.port && uri.href === uri.origin + "/" && !uri.hostname.startsWith("br-green-forest-bh9hcpew.storage.");
  } catch { return false; }
};
const storageProblems = (env) => [
  ...all("NEON_STORAGE_REGION", "NEON_STORAGE_ACCESS_KEY_ID", "NEON_STORAGE_SECRET_ACCESS_KEY")(env),
  ...(!storageEndpoint(text(env,"NEON_STORAGE_ENDPOINT")) ? ["NEON_STORAGE_ENDPOINT"] : []),
  ...(!text(env,"NEON_STORAGE_BUCKET") || text(env,"NEON_STORAGE_BUCKET") === "relais-vtc-pilote-prive" ? ["NEON_STORAGE_BUCKET"] : [])
];
export const CHECKS = [
  ["Appli complète activée", (env) => (text(env, "RELAIS_APP_COMPLETE") === "1" ? [] : ["RELAIS_APP_COMPLETE"])],
  ["Base de données", (env) => ["DATABASE_URL", ...(text(env,"DATABASE_URL_UNPOOLED")?["DATABASE_URL_UNPOOLED"]:[])].filter(k=>!commercialDb(text(env,k)))],
  ["Comptes (Neon Auth)", (env) => [...all("NEON_AUTH_BASE_URL")(env), ...(text(env, "NEON_AUTH_COOKIE_SECRET").length < 32 ? ["NEON_AUTH_COOKIE_SECRET"] : [])]],
  ["Photos et justificatifs", storageProblems],
  ["Adresse définitive du site", (env) => (/^https:\/\/(?!.*\.vercel\.app)[a-z0-9.-]+\.[a-z]{2,}\/?$/.test(text(env, "NEXT_PUBLIC_SITE_URL")) ? [] : ["NEXT_PUBLIC_SITE_URL"])],
  ["E-mails (Brevo)", (env) => [...all("BREVO_API_KEY")(env), ...(/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(text(env, "NOTIFY_FROM_EMAIL")) ? [] : ["NOTIFY_FROM_EMAIL"])]],
  ["Notifications du téléphone", all("RELAIS_VAPID_PUBLIC_KEY", "RELAIS_VAPID_PRIVATE_KEY")],
  ["Tâche planifiée du soir", (env) => (text(env, "CRON_SECRET").length < 16 ? ["CRON_SECRET"] : [])],
  ["Itinéraires Google", (env) => (text(env, "GOOGLE_ROUTES_API_KEY") || text(env, "GOOGLE_MAPS_API_KEY") ? [] : ["GOOGLE_ROUTES_API_KEY"])],
  ["Surveillance des erreurs", all("SENTRY_DSN", "NEXT_PUBLIC_SENTRY_DSN")],
  // Avant l'ouverture (RELAIS_SITE_OUVERT=1), seules les adresses invitées ont un compte.
  ["Comptes : invités, ou site ouvert", (env) => (text(env, "RELAIS_SITE_OUVERT") === "1" || text(env, "RELAIS_COMPTES_OUVERTS") === "1" || /@/.test(text(env, "RELAIS_INVITES")) ? [] : ["RELAIS_INVITES"])],
  // Règle du projet : aucun paiement réel avant la validation juridique, aucun réglage du pilote en production.
  ["Aucun paiement réel ni réglage du pilote", (env) => Object.keys(env).filter((k) => text(env, k) && (/^RELAIS_(?:PILOT|MOBILE_PILOT|QA_)/.test(k) || /STRIPE.*(KEY|SECRET)/.test(k)))],
];

export const report = (env) => CHECKS.map(([label, test]) => ({ label, problems: test(env) }));

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const rows = report(process.env);
  for (const { label, problems } of rows) console.log(`${problems.length ? "À FAIRE" : "OK     "}  ${label}${problems.length ? ` : ${problems.join(", ")}` : ""}`);
  if (rows.some((r) => r.problems.length)) process.exitCode = 1;
}
