/**
 * Installe toutes les migrations dans une base Neon VIDE du projet relais-vtc. Lancé une seule fois, dans un build Vercel dédié
 * (branche ops/installer-vraie-base), pour que l'accès à la base reste dans Vercel.
 * Usage : node scripts/install-database.mjs <essai|reel> <ep-...>
 *   essai : joue aussi chaque test SQL juste après sa migration (données fictives, toujours annulées).
 *   reel  : migrations seulement.
 * N'affiche jamais l'adresse complète ni le mot de passe.
 */
import { readdir, readFile } from "node:fs/promises";
import { Client } from "@neondatabase/serverless";

const [, , mode, endpoint] = process.argv;
if (!["essai", "reel"].includes(mode) || !/^ep-[a-z0-9-]+$/.test(endpoint ?? "")) throw new Error("Usage : install-database.mjs <essai|reel> <ep-...>");
const url = new URL(process.env.DATABASE_URL ?? "http://absente");
if (!url.protocol.startsWith("postgres")) throw new Error("DATABASE_URL absente");
url.hostname = url.hostname.replace(/^ep-[a-z0-9-]+/, endpoint); // connexion directe, sans « -pooler »
url.pathname = "/relais";
const secrets = [decodeURIComponent(url.password), url.password].filter(Boolean);
const safe = (m) => secrets.reduce((t, s) => t.split(s).join("***"), String(m));

const M = new URL("../../../packages/db/migrations/", import.meta.url), T = new URL("../../../packages/db/tests/", import.meta.url);
const db = new Client(url.toString());
let step = "connexion";
try {
  await db.connect();
  step = "contrôles";
  const { rows: [s] } = await db.query("SELECT current_database() AS base, to_regnamespace('app') IS NOT NULL AS app, (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> 'spatial_ref_sys')::int AS tables");
  if (s.base !== "relais" || s.app || s.tables) throw new Error(`Base refusée, elle n'est pas vide : ${JSON.stringify(s)}`);
  const files = (await readdir(M)).filter((f) => f.endsWith(".sql")).sort(), tests = (await readdir(T)).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
  const failed = [];
  for (const f of files) {
    step = f;
    let sql = await readFile(new URL(f, M), "utf8");
    // Une nouvelle valeur d'énumération doit être validée avant d'être utilisée.
    for (const [add] of sql.matchAll(/^ALTER TYPE[^;]+ADD VALUE[^;]+;/gim)) { await db.query(add); sql = sql.replace(add, ""); }
    await db.query(sql);
    if (mode === "essai") for (const t of tests.filter((t) => t.slice(0, 4) === f.slice(0, 4))) {
      let outcome = "TESTS_OK absent";
      try { await db.query(await readFile(new URL(t, T), "utf8")); } catch (e) { outcome = e.message; }
      await db.query("ROLLBACK; RESET ROLE; RESET ALL");
      if (outcome !== "TESTS_OK") failed.push(`${t} : ${safe(outcome).split("\n")[0].slice(0, 200)}`);
    }
  }
  step = "bilan";
  const { rows: [r] } = await db.query(`SELECT
    (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'app' AND c.relkind = 'r')::int AS tables,
    (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'app' AND c.relkind = 'r' AND NOT c.relrowsecurity)::int AS sans_regles,
    (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'app')::int AS fonctions,
    (SELECT count(*) FROM app.profiles)::int AS comptes, (SELECT count(*) FROM app.bookings)::int AS courses, (SELECT live FROM app.billing_settings) AS paiement_reel`);
  console.log(`INSTALLATION ${mode} : ${files.length} migrations, ${JSON.stringify(r)}`);
  if (mode === "essai") console.log(`TESTS en échec : ${failed.length}`);
  for (const f of failed) console.log(`ECHEC ${f}`);
} catch (e) {
  console.log(`ARRET a l'étape ${step} : ${safe(e.message)}`);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
