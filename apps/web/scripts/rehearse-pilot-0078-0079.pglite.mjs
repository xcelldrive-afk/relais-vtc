// Disposable local database only: no URL, remote client, environment credentials or real data.
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { CATALOG, PRESERVATION, REQUESTS_SNAPSHOT, SECURITY, decide, readBatch, rehearsePreparedBatch } from "./prepare-pilot-0078-0079.mjs";

const root = process.argv[2];
if (!root) throw Error("Indiquer le répertoire local du paquet @electric-sql/pglite");
const mod = p => import(pathToFileURL(resolve(root, "dist", p)).href);
const { PGlite } = await mod("index.js"), { pgcrypto } = await mod("contrib/pgcrypto.js"), { unaccent } = await mod("contrib/unaccent.js");
const migrations = new URL("../../../packages/db/migrations/", import.meta.url), fixtures = new URL("../../../packages/db/tests/", import.meta.url);
const dir = await mkdtemp(join(tmpdir(), "relais-local-0078-0079-"));
let db;
try {
  db = new PGlite(dir);
  await db.waitReady;
  await db.exec("CREATE DATABASE relais_pilote");
  await db.close();
  db = new PGlite(dir, { database: "relais_pilote", extensions: { pgcrypto, unaccent } });
  await db.waitReady;
  assert.equal((await db.query("SELECT current_database() AS database")).rows[0].database, "relais_pilote");
  await db.exec(`CREATE DOMAIN public.geography AS text;
   CREATE FUNCTION public.ST_MakePoint(float8,float8) RETURNS text LANGUAGE sql IMMUTABLE AS $$SELECT $1::text||','||$2::text$$;
   CREATE FUNCTION public.ST_SetSRID(text,int) RETURNS text LANGUAGE sql IMMUTABLE AS $$SELECT $1$$;
   CREATE FUNCTION public.ST_DWithin(geography,geography,float8) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$SELECT true$$;`);
  for (const file of (await readdir(migrations)).sort().filter(f => f.endsWith(".sql") && Number(f.slice(0, 4)) <= 77)) {
    let sql = (await readFile(new URL(file, migrations), "utf8")).replace(/CREATE EXTENSION IF NOT EXISTS postgis;/gi, "").replace(/geography\(Point,\s*4326\)/gi, "geography").replace(/CREATE INDEX ON app.bookings USING gist \(pickup_point\);/gi, "");
    for (const m of sql.matchAll(/ALTER TYPE[^;]+ADD VALUE[^;]+;/gi)) await db.exec(m[0]);
    sql = sql.replace(/ALTER TYPE[^;]+ADD VALUE[^;]+;/gi, "");
    await db.exec(sql);
  }
  console.log("Baseline locale 0001–0077 installée ; géographie simulée.");
  await db.exec(`BEGIN;
   INSERT INTO app.profiles(id,display_name,role) VALUES('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Chauffeur fictif','driver');
   INSERT INTO app.drivers(id,slug,company_name,status) VALUES('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','fixture-avant','Société fictive','verified');
   INSERT INTO app.clients(id,owner_driver_id,full_name) VALUES('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Client fictif');
   INSERT INTO app.bookings(id,owner_driver_id,client_id,reference,source,pickup_at,pickup_address,dropoff_address) VALUES('cccccccc-cccc-4ccc-8ccc-cccccccccccc','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','RV-2612-990099','own',now()+interval '2 days','Gare fictive','Aéroport fictif');
   INSERT INTO app.price_versions(booking_id,total_cents,created_by) VALUES('cccccccc-cccc-4ccc-8ccc-cccccccccccc',4321,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
   INSERT INTO app.notifications(recipient_id,kind,title,body,link) VALUES('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','account_update','Notification fictive','Exemple local','/espace');
   COMMIT;`);
  const client = { query: async sql => (await db.exec(sql)).at(-1) ?? { rows: [] } };
  const rehearse = () => rehearsePreparedBatch(client, { mode: "rehearsal" });
  const state = async () => decide((await db.query(CATALOG)).rows[0]);
  const before = (await db.query(PRESERVATION)).rows[0];
  assert.equal(before.profiles_count, "1");
  assert.equal(before.bookings_count, "1");
  assert.equal(before.notifications_count, "1");
  assert.equal(await state(), "apply");

  await db.exec("CREATE TABLE app.passenger_change_requests (id uuid)");
  await assert.rejects(rehearse(), /annulée/);
  assert.equal((await db.query("SELECT to_regclass('app.passenger_change_requests') IS NOT NULL AS present")).rows[0].present, true);
  await db.exec("DROP TABLE app.passenger_change_requests");
  console.log("Objet partiel : arrêt, aucune correction forcée.");

  await db.exec("UPDATE app.pilot_payment_policy SET required=true");
  await assert.rejects(rehearse(), /annulée/);
  assert.equal(await state(), "apply");
  await db.exec("UPDATE app.pilot_payment_policy SET required=false");

  const interrupted = { query: async sql => {
    if (sql.startsWith("-- Supervision")) throw Error("Interruption locale simulée");
    return client.query(sql);
  }};
  await assert.rejects(rehearsePreparedBatch(interrupted, { mode: "rehearsal" }), /0079/);
  assert.equal(await state(), "apply");
  assert.deepEqual((await db.query(PRESERVATION)).rows[0], before);
  console.log("Interruption entre les deux migrations : rollback intégral.");

  assert.equal((await rehearse()).outcome, "rehearsed");
  assert.equal(await state(), "apply");
  assert.deepEqual((await db.query(PRESERVATION)).rows[0], before);
  console.log("Répétition exacte : aucun objet ni historique modifié.");

  // Install the exact manifest exclusively inside this disposable PGlite database
  // to verify both SQL functional fixtures and the already-present catalogue.
  const files = await readBatch();
  await db.exec("BEGIN");
  for (const file of files) await db.exec(file.sql);
  await db.exec("COMMIT");
  assert.equal(await state(), "skip");
  assert.deepEqual((await db.query(PRESERVATION)).rows[0], before);
  assert.deepEqual((await db.query(SECURITY)).rows[0], { requests_private: true, constraints_valid: true, indexes_valid: true, functions_private: true });

  for (const file of files) {
    try { await db.exec(await readFile(new URL(file.name, fixtures), "utf8")); throw Error("TESTS_OK absent"); }
    catch (e) { if (e.message !== "TESTS_OK") throw e; console.log(file.name, "TESTS_OK"); }
  }

  await db.exec(`INSERT INTO app.passenger_change_requests(id,booking_id,kind,note) VALUES('dddddddd-dddd-4ddd-8ddd-dddddddddddd','cccccccc-cccc-4ccc-8ccc-cccccccccccc','modify','Demande fictive')`);
  const existing = (await db.query(REQUESTS_SNAPSHOT)).rows[0];
  assert.equal(existing.count, "1");
  assert.equal((await rehearse()).outcome, "already-present");
  assert.deepEqual((await db.query(REQUESTS_SNAPSHOT)).rows[0], existing);

  await db.exec("ALTER TABLE app.passenger_change_requests DISABLE ROW LEVEL SECURITY");
  assert.equal(await state(), "skip");
  await assert.rejects(rehearse(), /annulée/);
  await db.exec("ALTER TABLE app.passenger_change_requests ENABLE ROW LEVEL SECURITY");
  await db.exec("GRANT EXECUTE ON FUNCTION app.admin_dispatch_watchlist(text,integer) TO PUBLIC");
  await assert.rejects(rehearse(), /annulée/);
  await db.exec("REVOKE EXECUTE ON FUNCTION app.admin_dispatch_watchlist(text,integer) FROM PUBLIC");
  await db.exec("DROP INDEX app.passenger_change_requests_history; CREATE INDEX passenger_change_requests_history ON app.passenger_change_requests(booking_id,created_at,id)");
  await assert.rejects(rehearse(), /annulée/);
  await db.exec("DROP INDEX app.passenger_change_requests_history; CREATE INDEX passenger_change_requests_history ON app.passenger_change_requests(booking_id,created_at DESC,id)");
  assert.equal((await rehearse()).outcome, "already-present");
  assert.deepEqual((await db.query(PRESERVATION)).rows[0], before);
  assert.deepEqual((await db.query(REQUESTS_SNAPSHOT)).rows[0], existing);
  console.log("État complet, demandes existantes conservées, RLS/grants invalides bloqués.");
  console.log("RECETTE LOCALE 0078–0079 OK. Aucune base distante utilisée.");
} finally {
  if (db) await db.close();
  await rm(dir, { recursive: true, force: true });
}
