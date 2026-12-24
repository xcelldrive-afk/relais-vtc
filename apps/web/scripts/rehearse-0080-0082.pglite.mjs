// Base jetable locale uniquement : aucune adresse distante, aucun identifiant, aucune donnée réelle.
// Usage : node apps/web/scripts/rehearse-0080-0082.pglite.mjs <dossier de @electric-sql/pglite>
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = process.argv[2];
if (!root) throw Error("Indiquer le répertoire local du paquet @electric-sql/pglite");
const mod = (p) => import(pathToFileURL(resolve(root, "dist", p)).href);
const { PGlite } = await mod("index.js"), { pgcrypto } = await mod("contrib/pgcrypto.js"), { unaccent } = await mod("contrib/unaccent.js");
const migrations = new URL("../../../packages/db/migrations/", import.meta.url), tests = new URL("../../../packages/db/tests/", import.meta.url);
const db = new PGlite({ extensions: { pgcrypto, unaccent } });
// Géographie simulée : « lon,lat » en texte.
await db.exec(`CREATE DOMAIN public.geography AS text; CREATE DOMAIN public.geometry AS text;
 CREATE FUNCTION public.ST_MakePoint(float8,float8) RETURNS text LANGUAGE sql IMMUTABLE AS $$SELECT $1::text||','||$2::text$$;
 CREATE FUNCTION public.ST_SetSRID(text,int) RETURNS text LANGUAGE sql IMMUTABLE AS $$SELECT $1$$;
 CREATE FUNCTION public.ST_X(geometry) RETURNS float8 LANGUAGE sql IMMUTABLE AS $$SELECT split_part($1::text,',',1)::float8$$;
 CREATE FUNCTION public.ST_Y(geometry) RETURNS float8 LANGUAGE sql IMMUTABLE AS $$SELECT split_part($1::text,',',2)::float8$$;
 CREATE FUNCTION public.ST_DWithin(geography,geography,float8) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$SELECT true$$;`);
for (const file of (await readdir(migrations)).filter((f) => f.endsWith(".sql")).sort()) {
  let sql = (await readFile(new URL(file, migrations), "utf8")).replace(/CREATE EXTENSION IF NOT EXISTS postgis;/gi, "")
    .replace(/geography\(Point,\s*4326\)/gi, "geography").replace(/CREATE INDEX ON app.bookings USING gist \(pickup_point\);/gi, "");
  for (const m of sql.matchAll(/ALTER TYPE[^;]+ADD VALUE[^;]+;/gi)) await db.exec(m[0]);
  sql = sql.replace(/ALTER TYPE[^;]+ADD VALUE[^;]+;/gi, "");
  await db.exec(sql);
}
for (const name of ["0080_ride_live_position.sql", "0081_push_subscriptions.sql", "0082_push_app_devices.sql"]) {
  let ok = false;
  try { await db.exec(await readFile(new URL(name, tests), "utf8")); } catch (e) { if (e.message !== "TESTS_OK") throw e; ok = true; }
  if (!ok) throw Error(`${name} : TESTS_OK absent`);
  console.log(name, "TESTS_OK");
}
await db.close();
