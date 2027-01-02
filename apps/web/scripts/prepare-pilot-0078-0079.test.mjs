import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MANIFEST, MARKERS, CATALOG, SECURITY, HISTORY, LOCK, PRESERVATION, REQUESTS_SNAPSHOT,
  readBatch, decide, rehearsePreparedBatch,
} from "./prepare-pilot-0078-0079.mjs";
import { CATALOG as priorCatalog, MIGRATIONS } from "./migrate-approved-pilot.mjs";
import { CATALOG as lastCatalog } from "./migrate-approved-pilot-0062-0063.mjs";
import { CATALOG as baselineCatalog, MARKERS as baselineMarkers, SECURITY as baselineSecurity } from "./prepare-pilot-0064-0077.mjs";

const catalog = value => ({ database: "relais_pilote", ...Object.fromEntries(MARKERS.map(k => [k, value])) });
const baseline = { database: "relais_pilote", ...Object.fromEntries(baselineMarkers.map(k => [k, true])) };
const prior = { database: "relais_pilote", baseline: true, ...Object.fromEntries(MIGRATIONS.map(k => [k, true])) };
const last = { database: "relais_pilote", consents: true, consent_fn: true, replacements: true, replace_fn: true, fingerprint: true, fingerprint_fn: true };
const fingerprints = Object.fromEntries(HISTORY.flatMap(t => [[t + "_count", "1"], [t + "_digest", "fixture-" + t]]));
const baselineSafe = { payment_off: true, private_tables: true, indexes_valid: true, guards_enabled: true };
const newSafe = { requests_private: true, constraints_valid: true, indexes_valid: true, functions_private: true };
const requests = { count: "0", digest: "fixture-empty" };

function mock({ initial = catalog(false), after = catalog(true), old = baseline, beforeSafe = baselineSafe, security = newSafe, changed = false, changeRequests = false, fail = false, rollbackFail = false } = {}) {
  const calls = [];
  let catalogs = 0, history = 0, requestReads = 0;
  return { calls, query: async sql => {
    calls.push(sql);
    if (sql === priorCatalog) return { rows: [prior] };
    if (sql === lastCatalog) return { rows: [last] };
    if (sql === baselineCatalog) return { rows: [old] };
    if (sql === baselineSecurity) return { rows: [beforeSafe] };
    if (sql === CATALOG) return { rows: [catalogs++ === 0 ? initial : after] };
    if (sql === PRESERVATION) return { rows: [history++ === 0 || !changed ? fingerprints : { ...fingerprints, bookings_digest: "changed" }] };
    if (sql === REQUESTS_SNAPSHOT) return { rows: [requestReads++ === 0 || !changeRequests ? requests : { count: "1", digest: "changed" }] };
    if (sql === SECURITY) return { rows: [security] };
    if (sql === "ROLLBACK" && rollbackFail) throw Error("fixture-rollback");
    if (sql.startsWith("-- Supervision") && fail) throw Error("fixture interne à ne pas afficher");
    return { rows: [] };
  }};
}

test("les deux migrations précises sont les seules admises, dans l'ordre et sans transaction interne", async () => {
  const files = await readBatch();
  assert.deepEqual(files.map(f => f.name), ["0078_passenger_change_requests.sql", "0079_admin_dispatch_watchlist.sql"]);
  assert.deepEqual(files.map(f => f.sha256), MANIFEST.map(f => f.sha256));
  assert(files.every(file => !/^BEGIN;$/m.test(file.sql) && !/^COMMIT;$/m.test(file.sql)));
  await assert.rejects(readBatch({ reader: async () => Buffer.from("altéré") }), /empreinte/);
  await assert.rejects(readBatch({ listing: async () => [...MANIFEST.map(f => f.name), "0079_supplément.sql"] }), /lot/i);
});

test("décision stricte : absent, complet ou état partiel bloqué", () => {
  assert.equal(decide(catalog(false)), "apply");
  assert.equal(decide(catalog(true)), "skip");
  assert.throws(() => decide({ ...catalog(false), [MARKERS[0]]: true }), /partiel/);
  assert.throws(() => decide({ ...catalog(true), [MARKERS.at(-1)]: undefined }), /partiel/);
  assert.throws(() => decide({ ...catalog(false), database: "relais" }), /base/i);
});

test("la répétition exécute seulement les deux DDL exacts puis revient à l'état initial", async () => {
  const db = mock();
  const result = await rehearsePreparedBatch(db, { mode: "rehearsal" });
  assert.deepEqual(result, { outcome: "rehearsed", migrations: 2, preserved: true, paymentRequired: false, committed: false });
  assert(db.calls.includes(LOCK));
  assert.equal(db.calls.at(-1), "ROLLBACK");
  assert.equal(db.calls.filter(sql => sql.startsWith("-- Demandes") || sql.startsWith("-- Supervision")).length, 2);
  assert(!db.calls.includes("COMMIT"));
});

test("le préparateur ne possède aucun mode d'application", async () => {
  for (const mode of [undefined, "apply", "commit"]) {
    const db = mock();
    await assert.rejects(rehearsePreparedBatch(db, { mode }), /mode/i);
    assert.deepEqual(db.calls, []);
  }
});

test("état complet : aucun DDL, historique des demandes conservé", async () => {
  const db = mock({ initial: catalog(true) });
  assert.equal((await rehearsePreparedBatch(db, { mode: "rehearsal" })).outcome, "already-present");
  assert(!db.calls.some(sql => sql.startsWith("-- Demandes") || sql.startsWith("-- Supervision")));
  assert.equal(db.calls.filter(sql => sql === REQUESTS_SNAPSHOT).length, 2);
  assert.equal(db.calls.at(-1), "ROLLBACK");
});

test("baseline, paiement, état partiel, interruption, intégrité, RLS ou permissions incorrectes bloquent", async () => {
  const states = [
    { old: { ...baseline, [baselineMarkers.at(-1)]: false } },
    { beforeSafe: { ...baselineSafe, payment_off: false } },
    { initial: { ...catalog(false), [MARKERS[0]]: true } },
    { initial: { ...catalog(false), database: "relais" } },
    { fail: true },
    { changed: true },
    { after: { ...catalog(true), [MARKERS.at(-1)]: false } },
    ...Object.keys(newSafe).map(k => ({ security: { ...newSafe, [k]: false } })),
    { initial: catalog(true), changeRequests: true },
  ];
  for (const state of states) {
    const db = mock(state);
    await assert.rejects(rehearsePreparedBatch(db, { mode: "rehearsal" }), e => /annulée/.test(e.message) && !e.message.includes("fixture interne"));
    assert.equal(db.calls.at(-1), "ROLLBACK");
    assert(!db.calls.includes("COMMIT"));
  }
});

test("un rollback incertain interdit toute relance automatique", async () => {
  const db = mock({ rollbackFail: true });
  await assert.rejects(rehearsePreparedBatch(db, { mode: "rehearsal" }), /rollback incertain/i);
  assert.equal(db.calls.filter(sql => sql === "ROLLBACK").length, 1);
  assert(!db.calls.includes("COMMIT"));
});
