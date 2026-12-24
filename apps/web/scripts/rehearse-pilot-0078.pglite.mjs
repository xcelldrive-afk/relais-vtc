// Local-only migration regression; PGlite is installed outside the repository.
// No database URL, network client, remote connection or user records are used.
import {readFile,readdir} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const root=process.argv[2];if(!root)throw Error("Indiquer le répertoire local du paquet @electric-sql/pglite");
const mod=p=>import(pathToFileURL(resolve(root,"dist",p)).href);
const {PGlite}=await mod("index.js"),{pgcrypto}=await mod("contrib/pgcrypto.js"),{unaccent}=await mod("contrib/unaccent.js");
const migrations=new URL("../../../packages/db/migrations/",import.meta.url),fixtures=new URL("../../../packages/db/tests/",import.meta.url);
const db=new PGlite({extensions:{pgcrypto,unaccent}});await db.waitReady;
try{
 await db.exec(`CREATE DOMAIN public.geography AS text;
 CREATE FUNCTION public.ST_MakePoint(float8,float8) RETURNS text LANGUAGE sql IMMUTABLE AS $$SELECT $1::text||','||$2::text$$;
 CREATE FUNCTION public.ST_SetSRID(text,int) RETURNS text LANGUAGE sql IMMUTABLE AS $$SELECT $1$$;
 CREATE FUNCTION public.ST_DWithin(geography,geography,float8) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$SELECT true$$;`);
 for(const file of (await readdir(migrations)).sort().filter(f=>f.endsWith(".sql")&&Number(f.slice(0,4))<=78)){
  let sql=(await readFile(new URL(file,migrations),"utf8")).replace(/CREATE EXTENSION IF NOT EXISTS postgis;/gi,"").replace(/geography\(Point,\s*4326\)/gi,"geography").replace(/CREATE INDEX ON app.bookings USING gist \(pickup_point\);/gi,"");
  try{for(const m of sql.matchAll(/ALTER TYPE[^;]+ADD VALUE[^;]+;/gi))await db.exec(m[0]);sql=sql.replace(/ALTER TYPE[^;]+ADD VALUE[^;]+;/gi,"");await db.exec(sql);}
  catch(e){throw Error("Migration "+file+": "+e.message);}
 }
 console.log("Baseline locale 0001–0078 installée (PostGIS simulé).");
 try{await db.exec(await readFile(new URL("0078_passenger_change_requests.sql",fixtures),"utf8"));throw Error("TESTS_OK absent");}
 catch(e){if(e.message!=="TESTS_OK")throw e;console.log("0078 TESTS_OK");}
}finally{await db.close();}
