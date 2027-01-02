// Base jetable locale uniquement : aucune adresse distante, aucun identifiant, aucune donnée réelle.
// Usage : node apps/web/scripts/rehearse-0080-0124.pglite.mjs <dossier de @electric-sql/pglite>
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
 CREATE FUNCTION public.ST_DWithin(geography,geography,float8) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$SELECT true$$;
 -- À plat, comme pour de petites distances en France.
 CREATE FUNCTION public.ST_Distance(geography,geography) RETURNS float8 LANGUAGE sql IMMUTABLE AS $$SELECT 111000*sqrt(power(split_part($1::text,',',2)::float8-split_part($2::text,',',2)::float8,2)+power(0.68*(split_part($1::text,',',1)::float8-split_part($2::text,',',1)::float8),2))$$;`);
for (const file of (await readdir(migrations)).filter((f) => f.endsWith(".sql")).sort()) {
  let sql = (await readFile(new URL(file, migrations), "utf8")).replace(/CREATE EXTENSION IF NOT EXISTS postgis;/gi, "")
    .replace(/geography\(Point,\s*4326\)/gi, "geography").replace(/CREATE INDEX ON app.bookings USING gist \(pickup_point\);/gi, "");
  for (const m of sql.matchAll(/ALTER TYPE[^;]+ADD VALUE[^;]+;/gi)) await db.exec(m[0]);
  sql = sql.replace(/ALTER TYPE[^;]+ADD VALUE[^;]+;/gi, "");
  await db.exec(sql);
  // Chaque test juste après sa migration : une migration suivante peut remplacer les fonctions testées.
  if (!["0080", "0081", "0082", "0083", "0084", "0085", "0086", "0087", "0088", "0089", "0090", "0091", "0092", "0093", "0094", "0095", "0096", "0097", "0098", "0099", "0100", "0101", "0102", "0103", "0104", "0105", "0106", "0107", "0108", "0109", "0110", "0112", "0113", "0114", "0115", "0116", "0117", "0118", "0119", "0120", "0121", "0122", "0123", "0124", "0125", "0126"].includes(file.slice(0, 4))) continue;
  let ok = false;
  try { await db.exec(await readFile(new URL(file, tests), "utf8")); } catch (e) { if (e.message !== "TESTS_OK") throw e; ok = true; }
  if (!ok) throw Error(`${file} : TESTS_OK absent`);
  console.log(file, "TESTS_OK");
}
await db.close();
