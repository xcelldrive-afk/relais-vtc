import { existsSync } from "node:fs";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { checkPilotWeb } from "./check-pilot-web.mjs";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);
const next = require.resolve("next/dist/bin/next");
const port = "39741";
const origin = `http://127.0.0.1:${port}`;

// Ne pas laisser Next charger les clés de développement d'un projet local.
if ([".env", ".env.local", ".env.production", ".env.production.local"].some((file) => existsSync(new URL(file, new URL("../", import.meta.url))))) {
  throw new Error("Lancez la recette dans une copie propre, sans fichier .env.");
}
const inherited = Object.fromEntries(["PATH", "HOME", "USERPROFILE", "SystemRoot", "TMPDIR", "TEMP", "LANG", "CI"].flatMap((key) =>
  process.env[key] === undefined ? [] : [[key, process.env[key]]],
));
const bootstrap = "https://ep-relais-fixture.neonauth.neon.tech/dummy/auth";
const env = {
  ...inherited,
  NEXT_TELEMETRY_DISABLED: "1",
  RELAIS_PILOT: "1",
  VERCEL_ENV: "preview",
  DATABASE_URL: "postgresql://fixture:fixture@ep-relais-fixture.neon.tech/dummy",
  RELAIS_PILOT_DB_HOST: "ep-relais-fixture.neon.tech",
  RELAIS_PILOT_DB_NAME: "dummy",
  RELAIS_PILOT_AUTH_URL: bootstrap,
  NEON_AUTH_BASE_URL: bootstrap,
  NEON_AUTH_COOKIE_SECRET: "test-deterministe-sans-secret-reel-2026",
};

const start = (args, timeout) => spawn(process.execPath, [next, ...args], { cwd, env, stdio: "inherit", timeout });
const [build] = await once(start(["build"], 240_000), "exit");
if (build !== 0) throw new Error("Échec du build de la recette pilote.");
const server = start(["start", "--hostname", "127.0.0.1", "--port", port], 90_000);
const serverExit = once(server, "exit");
try {
  let ready = false;
  for (let attempt = 0; attempt < 30 && server.exitCode === null; attempt++) {
    try {
      const probe = await fetch(origin, { redirect: "manual", signal: AbortSignal.timeout(2000) });
      await probe.body?.cancel();
      ready = true;
      break;
    } catch { await wait(300); }
  }
  if (!ready || server.exitCode !== null) throw new Error("Le serveur de recette n’a pas démarré.");
  const checked = await checkPilotWeb(origin);
  for (const path of ["/api/auth/phone-number/send-otp","/api/auth/sign-in/phone-number","/api/auth/sign-in/magic-link","/api/auth/sign-in/email-otp","/api/auth/email-otp/send-verification-otp"]) {
    const reply = await fetch(origin+path,{method:"POST",headers:{"content-type":"application/json"},body:"{}",redirect:"manual",signal:AbortSignal.timeout(6000)});
    if(reply.status!==403)throw new Error("Proxy Auth brut non bloqué : "+path+" HTTP "+reply.status);
    await reply.body?.cancel();
    checked.push(path+" (POST bloqué)");
  }
  const checkout = await fetch(origin+"/passager/courses/paiement?reference=RV-2612-000042", {redirect:"manual",signal:AbortSignal.timeout(6000)});
  const location=checkout.headers.get("location");
  if(checkout.status!==307 || !location || new URL(location, origin).pathname!=="/connexion" || new URL(location,origin).searchParams.get("espace")!=="passager") throw new Error("Écran paiement sans session non protégé");
  await checkout.body?.cancel(); checked.push("/passager/courses/paiement (accès protégé)");
  const webhook=await fetch(origin+"/api/stripe/pilote",{method:"POST",body:"{}",signal:AbortSignal.timeout(6000)});
  if(webhook.status!==404)throw new Error("Webhook Stripe non désactivé sur le pilote local");
  await webhook.body?.cancel(); checked.push("/api/stripe/pilote (désactivé)");
  const vehicleDoc=await fetch(origin+"/api/vehicules/pieces/11111111-1111-4111-8111-111111111111",{redirect:"manual",signal:AbortSignal.timeout(6000)});
  if(vehicleDoc.status!==404||!vehicleDoc.headers.get("cache-control")?.includes("no-store"))throw new Error("Téléchargement de justificatif véhicule non bloqué sur le pilote local");
  await vehicleDoc.body?.cancel();checked.push("/api/vehicules/pieces (désactivé)");
  console.log(`Recette pilote réussie : ${checked.join(", ")}`);
} finally {
  if (server.exitCode === null && server.signalCode === null) server.kill();
  await serverExit;
}
