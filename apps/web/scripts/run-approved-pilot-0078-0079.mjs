// Temporary operator for the owner's explicit approval 0078–0079 and Preview d9431fe.
// No permanent build hook, no credentials logged, cannot publish the maintenance deployment.
import {fileURLToPath} from "node:url";
import {CATALOG as priorCatalog, decideBatch as decidePrior} from "./migrate-approved-pilot.mjs";
import {CATALOG as lastCatalog, decide as decideLast} from "./migrate-approved-pilot-0062-0063.mjs";
import {CATALOG as baselineCatalog, decide as decideBaseline, SECURITY as baselineSecurity, validatePreparedTarget} from "./prepare-pilot-0064-0077.mjs";
import {readBatch, decide, CATALOG, HISTORY, LOCK, PRESERVATION, REQUESTS_SNAPSHOT, SECURITY, rehearsePreparedBatch} from "./prepare-pilot-0078-0079.mjs";
const APPROVAL = "PREVIEW_RELAIS_PILOTE_0078_0079";
export function validateInvocation(args,env) {
 const sha = args[1]?.startsWith("--revision=") ? args[1].slice(11) : "";
 if(args.length!==2 || args[0]!=="--apply="+APPROVAL || !/^[a-f0-9]{40}$/.test(sha) || sha!==env.VERCEL_GIT_COMMIT_SHA || env.VERCEL!=="1" || env.VERCEL_ENV!=="preview" || env.VERCEL_GIT_COMMIT_REF!=="release/pilote-chauffeurs-v1") throw Error("Invocation pilote non conforme");
 return sha;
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

/** Isolated approved operator. No normal build hook. */
export async function applyApprovedBatch(client, { approval } = {}) {
  if (approval !== APPROVAL) throw Error("Autorisation spécifique requise");
  const files = await readBatch();
  let stage = "précontrôle", transaction = false, committing = false;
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
    committing = true;
    await client.query("COMMIT"); transaction = false;
    return { outcome: plan === "skip" ? "already-present" : "applied", migrations: files.length, preserved: true, paymentRequired: false, committed: true };
  } catch {
    if (committing) throw Error("COMMIT incertain : vérifier le catalogue, ne pas relancer.");
    if (transaction) {
      try { await client.query("ROLLBACK"); }
      catch { throw Error("Rollback incertain : vérifier le catalogue, ne pas relancer."); }
    }
    throw Error("Migration pilote annulée à " + stage + ". Aucun lot partiel validé.");
  }
}

function proof(result,accepted,committed) {
 if(!accepted.includes(result?.outcome)||result.migrations!==2||result.preserved!==true||result.paymentRequired!==false||result.committed!==committed) throw Error("Preuve du lot incomplète");
}
export async function runAuthorised(args,env,{validate,connect,rehearse,apply,log=()=>{}}) {
 validateInvocation(args,env);
 const url=validate(env);
 let client;
 try {
  client=await connect(url);
  // First establish the actual baseline and absence/completeness in a read-only transaction.
  await client.query("BEGIN READ ONLY");
  try {
   await client.query("SET LOCAL statement_timeout='60s'");
   await checkBaseline(client);
   const state=decide(await row(client,CATALOG));
   if(state==="skip"&&!safeNew(await row(client,SECURITY))) throw Error("Catalogue non conforme");
   await client.query("ROLLBACK");
   log("RELAIS_PRECHECK_0078_0079",{state,baseline:true});
  } catch {try{await client.query("ROLLBACK")}catch{};throw Error("Précontrôle pilote non conforme");}
  const rehearsal=await rehearse(client,{mode:"rehearsal"});proof(rehearsal,["rehearsed","already-present"],false);
  log("RELAIS_REHEARSAL_0078_0079",rehearsal);
  const applied=await apply(client,{approval:APPROVAL});proof(applied,["applied","already-present"],true);
  log("RELAIS_APPLIED_0078_0079",applied);
  return applied;
 } finally {if(client)try{await client.end()}catch{}}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 try{
  validateInvocation(process.argv.slice(2),process.env);
  const {Client,neonConfig}=await import("@neondatabase/serverless");
  if(typeof WebSocket!=="undefined")neonConfig.webSocketConstructor=WebSocket;
  await runAuthorised(process.argv.slice(2),process.env,{
   validate:validatePreparedTarget,rehearse:rehearsePreparedBatch,apply:applyApprovedBatch,
   connect:async connectionString=>{const c=new Client({connectionString});try{await c.connect();return c}catch{try{await c.end()}catch{};throw Error("Connexion pilote non conforme");}},
   log:(marker,data)=>console.log(marker+" "+JSON.stringify(data)),
  });
  console.log("RELAIS_MAINTENANCE_SUCCESS_NO_PUBLISH");process.exitCode=78;
 }catch(e){
  const safe=typeof e.message==="string"&&/^(Migration pilote annulée à |Répétition pilote annulée à |COMMIT incertain|Rollback incertain|Précontrôle pilote non conforme|Preuve du lot incomplète|Invocation pilote non conforme)/.test(e.message)?e.message:"Connexion ou configuration pilote non conforme";
  console.error("RELAIS_PILOT_BLOCKED "+safe);process.exitCode=1;
 }
}
