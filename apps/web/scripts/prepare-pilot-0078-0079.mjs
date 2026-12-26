// Fixed, rollback-only rehearsal of the next pilot schema batch.
// This module opens no connection; the local PGlite harness supplies the client.
// It deliberately has no apply mode, CLI, automatic deployment hook or COMMIT.
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { CATALOG as priorCatalog, decideBatch as decidePrior } from "./migrate-approved-pilot.mjs";
import { CATALOG as lastCatalog, decide as decideLast } from "./migrate-approved-pilot-0062-0063.mjs";
import {
  CATALOG as baselineCatalog, decide as decideBaseline, SECURITY as baselineSecurity,
  HISTORICAL_TABLES,
} from "./prepare-pilot-0064-0077.mjs";

export const MANIFEST = Object.freeze([
  Object.freeze({ name: "0078_passenger_change_requests.sql", sha256: "c84cc07207d2d72066929188f907ae755e6d8b4325a867e9a4e7f9a4f0abca12" }),
  Object.freeze({ name: "0079_admin_dispatch_watchlist.sql", sha256: "b68537214538a7e35cbfcc9ebbaca68a74f9cc88bb3b60f9f9a87e6976f65041" }),
]);

const requests = "passenger_change_requests";
const functions = [
  ["passenger_change_context", "text", "jsonb", "s"],
  ["passenger_submit_change", "text,uuid,text,text", "text", "v"],
  ["driver_change_context", "uuid", "jsonb", "s"],
  ["driver_read_change", "uuid,uuid", "text", "v"],
  ["admin_dispatch_watchlist", "text,integer", "jsonb", "s"],
];
const table = n => `to_regclass('app.${n}') IS NOT NULL`;
const column = n => `EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('app.${requests}') AND attname='${n}' AND NOT attisdropped)`;
const constraint = n => `EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('app.${requests}') AND conname='${requests}_${n}')`;
const functionExists = (name, args) => `to_regprocedure('app.${name}(${args})') IS NOT NULL`;
const anyFunction = name => `EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='app' AND p.proname='${name}')`;
const markers = {
  requests_table: table(requests),
  request_pk: table(requests + "_pkey"),
  request_pending: table(requests + "_pending"),
  request_history: table(requests + "_history"),
  ...Object.fromEntries(["id", "booking_id", "kind", "note", "created_at", "read_at"].map(n => ["column_" + n, column(n)])),
  ...Object.fromEntries(["pkey", "booking_id_fkey", "kind_check", "note_check"].map(n => ["constraint_" + n, constraint(n)])),
  ...Object.fromEntries(functions.flatMap(([n, a]) => [[n, functionExists(n, a)], [n + "_named", anyFunction(n)]])),
};
export const MARKERS = Object.freeze(Object.keys(markers));
export const CATALOG = "SELECT current_database() AS database,\n" + MARKERS.map(k => `${markers[k]} AS ${k}`).join(",\n");

// Existing history is checked in the database; no rows or fingerprints are printed.
export const HISTORY = Object.freeze([...new Set([
  ...HISTORICAL_TABLES, "notifications", "passenger_booking_accounts",
  "booking_network_preferences", "network_quote_replacements",
  "pilot_checkout_attempts", "pilot_payment_policy",
])]);
export const LOCK = `LOCK TABLE ${HISTORY.map(t => "app." + t).join(", ")} IN SHARE MODE`;
const digest = name => `(SELECT md5(coalesce(string_agg(md5(to_jsonb(r)::text),',' ORDER BY md5(to_jsonb(r)::text)),'')) FROM app.${name} r)`;
export const PRESERVATION = "SELECT " + HISTORY.map(t => `(SELECT count(*)::text FROM app.${t}) AS ${t}_count, ${digest(t)} AS ${t}_digest`).join(",\n");
export const REQUESTS_SNAPSHOT = `SELECT (SELECT count(*)::text FROM app.${requests}) AS count, ${digest(requests)} AS digest`;

const names = functions.map(([n]) => `'${n}'`).join(",");
const exactFunctions = functions.map(([n,a,r,v]) => `(p.oid=to_regprocedure('app.${n}(${a})') AND p.prorettype='${r}'::regtype AND p.provolatile='${v}')`).join(" OR ");
export const SECURITY = `SELECT
 (SELECT count(*)=1 AND bool_and(c.relkind='r' AND c.relrowsecurity
   AND c.relowner<>(SELECT oid FROM pg_roles WHERE rolname='app_user')
   AND NOT has_table_privilege('app_user',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app' AND c.relname='${requests}') AS requests_private,
 (SELECT count(*)=4 AND bool_and(convalidated AND (
   (conname='${requests}_pkey' AND contype='p')
   OR (conname='${requests}_booking_id_fkey' AND contype='f' AND confrelid=to_regclass('app.bookings') AND confdeltype='c')
   OR (conname IN ('${requests}_kind_check','${requests}_note_check') AND contype='c')))
  FROM pg_constraint WHERE conrelid=to_regclass('app.${requests}') AND conname IN ('${requests}_pkey','${requests}_booking_id_fkey','${requests}_kind_check','${requests}_note_check')) AS constraints_valid,
 (SELECT count(*)=3 AND bool_and(i.indisvalid AND i.indisready AND (
   (c.relname='${requests}_pkey' AND i.indisprimary AND i.indisunique AND i.indnkeyatts=1 AND pg_get_indexdef(c.oid,1,true)='id')
   OR (c.relname='${requests}_pending' AND i.indisunique AND pg_get_expr(i.indpred,i.indrelid)='(read_at IS NULL)' AND i.indnkeyatts=1 AND pg_get_indexdef(c.oid,1,true)='booking_id')
   OR (c.relname='${requests}_history' AND NOT i.indisunique AND i.indpred IS NULL AND i.indnkeyatts=3 AND pg_get_indexdef(c.oid,1,true)='booking_id' AND pg_get_indexdef(c.oid,2,true)='created_at' AND (i.indoption[1] & 1)=1 AND pg_get_indexdef(c.oid,3,true)='id')))
  FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='app' AND i.indrelid=to_regclass('app.${requests}') AND c.relname IN ('${requests}_pkey','${requests}_pending','${requests}_history')) AS indexes_valid,
 (SELECT count(*)=${functions.length} AND bool_and((${exactFunctions}) AND p.prosecdef
   AND p.proowner<>(SELECT oid FROM pg_roles WHERE rolname='app_user')
   AND cardinality(p.proconfig)=1 AND EXISTS(SELECT 1 FROM unnest(p.proconfig) cfg WHERE replace(cfg,' ','')='search_path=app,pg_temp')
   AND has_function_privilege('app_user',p.oid,'EXECUTE')
   AND NOT EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) acl WHERE acl.grantee=0 AND acl.privilege_type='EXECUTE'))
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='app' AND p.proname IN (${names})) AS functions_private`;

export async function readBatch({ reader = readFile, listing = readdir } = {}) {
  const dir = new URL("../../../packages/db/migrations/", import.meta.url);
  const files = (await listing(dir)).filter(n => /^007[89]_.*\.sql$/.test(n)).sort();
  if (files.length !== MANIFEST.length || files.some((n, i) => n !== MANIFEST[i].name)) throw Error("Lot 0078–0079 non conforme");
  return Promise.all(MANIFEST.map(async ({ name, sha256 }) => {
    const bytes = await reader(new URL(name, dir));
    if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw Error("Migration empreinte différente : " + name);
    const input = bytes.toString("utf8");
    if ((input.match(/^BEGIN;[ \t]*$/gm) ?? []).length !== 1 || (input.match(/^COMMIT;[ \t]*$/gm) ?? []).length !== 1 || !input.trimEnd().endsWith("COMMIT;")) throw Error("Transaction externe non conforme : " + name);
    return { name, sha256, sql: input.replace(/^BEGIN;[ \t]*$/m, "").replace(/COMMIT;\s*$/, "") };
  }));
}

export function decide(state) {
  if (state?.database !== "relais_pilote") throw Error("Base non conforme");
  if (MARKERS.every(k => state[k] === true)) return "skip";
  if (MARKERS.every(k => state[k] === false)) return "apply";
  throw Error("Lot partiel, aucune nouvelle migration automatique");
}

const row = async (client, sql) => (await client.query(sql)).rows[0];
const same = (a, b, keys) => keys.every(k => typeof a?.[k] === "string" && a[k] === b?.[k]);
const safeBaseline = s => ["payment_off", "private_tables", "indexes_valid", "guards_enabled"].every(k => s?.[k] === true);
const safeNew = s => ["requests_private", "constraints_valid", "indexes_valid", "functions_private"].every(k => s?.[k] === true);
async function checkBaseline(client) {
  if (decidePrior(await row(client, priorCatalog)) !== "skip" ||
      decideLast(await row(client, lastCatalog)) !== "skip" ||
      decideBaseline(await row(client, baselineCatalog)) !== "skip" ||
      !safeBaseline(await row(client, baselineSecurity))) throw Error("Baseline 0077 non conforme");
}

/** Rehearsal only. Call with a local, disposable test database; no connection is opened here.
 * Even a fully present batch is always rolled back, never applied or retried.
 */
export async function rehearsePreparedBatch(client, { mode } = {}) {
  if (mode !== "rehearsal") throw Error("Mode non conforme : répétition uniquement");
  const files = await readBatch();
  let stage = "précontrôle", transaction = false, rollingBack = false;
  try {
    await client.query("BEGIN"); transaction = true;
    await client.query("SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='60s';");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('relais-pilote-0078-0079'))");
    await checkBaseline(client);
    await client.query(LOCK);
    const plan = decide(await row(client, CATALOG));
    if (plan === "skip") await client.query("LOCK TABLE app.passenger_change_requests IN SHARE MODE");
    const before = await row(client, PRESERVATION);
    const originalRequests = plan === "skip" ? await row(client, REQUESTS_SNAPSHOT) : null;
    if (plan === "apply") for (const file of files) {
      stage = file.name;
      await client.query(file.sql);
    }
    stage = "contrôle final";
    const after = await row(client, PRESERVATION);
    const currentRequests = await row(client, REQUESTS_SNAPSHOT);
    const historyKeys = HISTORY.flatMap(t => [t + "_count", t + "_digest"]);
    if (decide(await row(client, CATALOG)) !== "skip" ||
        !same(before, after, historyKeys) || !safeNew(await row(client, SECURITY)) ||
        (plan === "skip" ? !same(originalRequests, currentRequests, ["count", "digest"]) : currentRequests?.count !== "0"))
      throw Error("Contrôle final incomplet");
    await checkBaseline(client);
    rollingBack = true;
    await client.query("ROLLBACK"); transaction = false;
    return { outcome: plan === "skip" ? "already-present" : "rehearsed", migrations: files.length, preserved: true, paymentRequired: false, committed: false };
  } catch {
    if (rollingBack) throw Error("Rollback incertain : vérifier le catalogue, ne pas relancer.");
    if (transaction) {
      try { await client.query("ROLLBACK"); }
      catch { throw Error("Rollback incertain : vérifier le catalogue, ne pas relancer."); }
    }
    throw Error("Répétition pilote annulée à " + stage + ". Aucun lot partiel validé.");
  }
}
