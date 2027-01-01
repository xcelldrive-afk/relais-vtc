import { existsSync } from "node:fs";

// À exécuter depuis apps/web. Aucune valeur ni requête réseau ne sort de ce script.
for (const file of [".env.local", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}
const has = (key) => !!process.env[key]?.trim();
const routes = has("GOOGLE_ROUTES_API_KEY") || has("GOOGLE_MAPS_API_KEY");
const anthropic = has("ANTHROPIC_API_KEY");
const checks = [
  ["Google Routes", routes, "estimation hors Google si non configuré"],
  ["Google Places", has("GOOGLE_PLACES_API_KEY") && process.env.RELAIS_GOOGLE_PLACES_ENABLED === "1", "recherche IGN par proximité sans clé"],
  ["Anthropic", anthropic, "saisie manuelle si non configuré"],
  ["Mistral (vocaux)", anthropic && has("MISTRAL_API_KEY"), "Anthropic et Mistral requis"],
  ["Neon (données)", has("DATABASE_URL"), "branche de test recommandée"],
  ["Neon Auth", has("NEON_AUTH_BASE_URL") && has("NEON_AUTH_COOKIE_SECRET"), "requis pour l’espace chauffeur"],
  ["Brevo (e-mails)", has("BREVO_API_KEY") && has("NOTIFY_FROM_EMAIL"), "notifications internes sans Brevo"],
  ["Neon Storage", ["NEON_STORAGE_ENDPOINT", "NEON_STORAGE_REGION", "NEON_STORAGE_BUCKET", "NEON_STORAGE_ACCESS_KEY_ID", "NEON_STORAGE_SECRET_ACCESS_KEY"].every(has), "photos et justificatifs"],
];
for (const [label, ready, alternate] of checks) {
  console.log(`${label} : ${ready ? "configuration présente (non vérifiée en ligne)" : `non configuré · ${alternate}`}`);
}
if (process.argv.includes("--strict") && (!routes || !anthropic)) process.exitCode = 1;
