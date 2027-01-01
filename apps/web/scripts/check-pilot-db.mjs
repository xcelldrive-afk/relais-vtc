// Recette métier sur un PostgreSQL jetable, jamais sur Neon ni une base existante.
// Le conteneur n'a ni réseau externe, ni port publié, ni montage du dépôt.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { exerciseConcurrentAcceptance } from "./check-pilot-db-concurrency.mjs";
import { exerciseConcurrentRoundTrip } from "./check-pilot-db-round-trip.mjs";
import { exerciseConcurrentInstant } from "./check-pilot-db-instant.mjs";
import { exerciseConcurrentSeries } from "./check-pilot-db-series.mjs";
import {buildBatchRehearsal} from "./prepare-pilot-0129-0138.mjs";

export const REQUIRED_FIXTURES=Object.freeze([
 "0001_parcours.sql",
 "0003_partage.sql",
 "0022_documents_chauffeur.sql",
 "0033_demande_passager_unique.sql",
 "0039_admin_targeted_offer.sql",
 "0064_pilot_checkout.sql",
 "0065_required_payment.sql",
 "0066_pilot_checkout_retry.sql",
 "0067_admin_pilot_payments.sql",
 "0068_commission_preview.sql",
 "0070_vehicle_documents.sql",
 "0071_vehicle_review.sql",
 "0078_passenger_change_requests.sql",
 "0090_paid_waiting_preview.sql",
 "0117_instant_booking.sql",
 "0121_passenger_series.sql",
 "0122_round_trips.sql",
 "0126_gps_test_offers.sql",
 "0127_business_ops_pagination.sql",
 "0128_platform_catalog.sql",
 "0129_series_overlap_guard.sql",
 "0130_admin_network_contacts.sql",
 "0131_admin_network_invites.sql",
 "0132_admin_network_assistance.sql",
 "0133_admin_network_referrers.sql",
 "0134_admin_network_operators.sql",
 "0135_admin_network_drivers.sql",
 "0136_admin_network_business.sql",
 "0137_driver_document_review_guard.sql",
 "0138_vehicle_first_inspection_due.sql",
]);

export function fixturePassed(result){
 if(result.status!==3||result.signal||result.error)return false;
 const errors=String(result.stderr??"").split(/\r?\n/).filter(line=>/\b(?:ERROR|FATAL|PANIC):/.test(line));
 return errors.length===1&&/^(?:psql:.*:\d+:\s*)?ERROR:\s+P0001:\s+TESTS_OK\s*$/.test(errors[0]);
}

export function planFixtures(migrations,fixtures){
 return REQUIRED_FIXTURES.map(fixture=>{
  if(!fixtures.includes(fixture))throw Error("Fixture obligatoire absente : "+fixture);
  const related=migrations.filter(m=>m.slice(0,4)===fixture.slice(0,4));
  if(related.length!==1)throw Error("Migration absente ou ambiguë : "+fixture);
  return {migration:related[0],fixture};
 }).sort((a,b)=>a.migration.localeCompare(b.migration));
}

const migrationsDir=new URL("../../../packages/db/migrations/",import.meta.url);
const fixturesDir=new URL("../../../packages/db/tests/",import.meta.url);
const image="postgis/postgis:17-3.7";
const database="relais_qa";
const env=Object.fromEntries(["PATH","HOME","TMPDIR","LANG"].flatMap(key=>process.env[key]===undefined?[]:[[key,process.env[key]]]));
function docker(args,{input,timeout=30000}={}){
 return spawnSync("docker",["--host","unix:///var/run/docker.sock",...args],{env,input,encoding:"utf8",timeout,maxBuffer:4*1024*1024});
}
function succeeded(result,label){
 if(result.status!==0||result.signal||result.error)throw Error(label+" : "+String(result.stderr||result.error?.message||result.signal||result.status).slice(-1800));
 return result.stdout.trim();
}
async function main(){
 const migrations=(await readdir(migrationsDir)).filter(f=>/^\d{4}_.*\.sql$/.test(f)).sort();
 const fixtures=await readdir(fixturesDir),plan=planFixtures(migrations,fixtures);
 const launch=docker(["run","--rm","-d","--network","none","--pull","missing",
  "-e","POSTGRES_PASSWORD=fixture-only-not-a-secret","-e","POSTGRES_DB="+database,image],{timeout:180000});
 let id="";
 try{
  id=succeeded(launch,"Démarrage PostgreSQL");
  assert.match(id,/^[a-f0-9]{64}$/,"ID du conteneur local invalide");
  let ready=false;
  for(let n=0;n<60;n++){
   // Le serveur temporaire d'initialisation n'écoute pas en TCP.
   if(docker(["exec",id,"pg_isready","-h","127.0.0.1","-U","postgres","-d",database],{timeout:4000}).status===0){ready=true;break;}
   await wait(1000);
  }
  assert.ok(ready,"PostgreSQL local non prêt");
  const args=["exec","-i",id,"psql","-X","--no-password","-h","/var/run/postgresql","-U","postgres","-d",database,
   "-qAt","-v","ON_ERROR_STOP=1","-v","VERBOSITY=verbose","-v","SHOW_CONTEXT=never","-f","-"];
  const psql=sql=>docker(args,{input:sql});
  function openPsql(){
   const child=spawn("docker",["--host","unix:///var/run/docker.sock",...args],{env,stdio:["pipe","pipe","pipe"]});
   let stdout="",stderr="",error,closed=false;
   child.stdout.setEncoding("utf8").on("data",chunk=>{stdout+=chunk;});
   child.stderr.setEncoding("utf8").on("data",chunk=>{stderr+=chunk;});
   child.on("error",err=>{error=err;});
   child.stdin.on("error",err=>{error=err;});
   const stop=()=>{if(!closed)child.kill("SIGKILL");};
   const timer=setTimeout(stop,35000);
   const result=new Promise(resolve=>child.once("close",(status,signal)=>{
    closed=true;clearTimeout(timer);resolve({status,signal,error,stdout,stderr});
   }));
   return {write:sql=>child.stdin.write(sql),end:sql=>child.stdin.end(sql),closed:()=>closed,stop,result};
  }
  const query=(sql,label)=>succeeded(psql(sql),label);
  assert.equal(query("SELECT current_database(),current_setting('server_version_num')::int/10000,to_regnamespace('app') IS NULL;","Identité locale"),"relais_qa|17|t");
  console.log("PostgreSQL 17 / PostGIS local isolé : "+query("SELECT postgis_lib_version();","Version PostGIS"));
  const failed=[];
  let checked=0;
  for(const migration of migrations){
   if(migration.startsWith("0129_")){
    assert.equal(query(await buildBatchRehearsal({database,mode:"rehearsal"}),"Répétition groupée 0129-0138"),"PILOT_BATCH_REHEARSED");
    console.log("Lot 0129–0138 répété dans une seule transaction et rollback vérifié.");
   }
   let sql=await readFile(new URL(migration,migrationsDir),"utf8");
   // Comme l'installateur existant : valider les valeurs d'énumération avant leur utilisation.
   for(const [add] of sql.matchAll(/^ALTER TYPE[^;]+ADD VALUE[^;]+;/gim)){
    query(add,"Enum "+migration);sql=sql.replace(add,"");
   }
   query(sql,"Migration "+migration);
   for(const {fixture} of plan.filter(p=>p.migration===migration)){
    const result=psql(await readFile(new URL(fixture,fixturesDir),"utf8"));
    if(fixturePassed(result)){
     checked++;console.log(fixture+" TESTS_OK (rollback)");
    }else{
     failed.push(fixture);console.error(fixture+" : "+String(result.stderr||result.error?.message||result.status).slice(-1800));
    }
    assert.equal(query("SELECT (SELECT count(*) FROM app.profiles),(SELECT count(*) FROM app.bookings);","Contrôle après "+fixture),"0|0","Des écritures de test ont persisté");
    if(query("SELECT to_regclass('app.notifications') IS NOT NULL;","Présence notifications")==="t")
     assert.equal(query("SELECT count(*) FROM app.notifications;","Contrôle notifications"),"0","Des notifications fictives ont persisté");
    for(const table of ["pilot_checkout_attempts","ledger_transactions"]){
     if(query("SELECT to_regclass('app."+table+"') IS NOT NULL;","Présence "+table)==="t")
      assert.equal(query("SELECT count(*) FROM app."+table+";","Contrôle "+table),"0","Des écritures financières fictives ont persisté");
    }
   }
  }
  assert.deepEqual(failed,[],"Fixtures SQL en échec");
  assert.equal(checked,REQUIRED_FIXTURES.length);
  // Réexécuter la protection d'accès documentaire sur le schéma FINAL, pas seulement après les migrations historiques.
  for(const fixture of ["0022_documents_chauffeur.sql","0070_vehicle_documents.sql"]){
   const result=psql(await readFile(new URL(fixture,fixturesDir),"utf8"));
   assert.ok(fixturePassed(result),fixture+" contrôle final : "+String(result.stderr||result.status).slice(-1800));
   assert.equal(query("SELECT (SELECT count(*) FROM app.profiles),(SELECT count(*) FROM app.bookings),(SELECT count(*) FROM app.driver_documents),(SELECT count(*) FROM app.vehicle_documents),(SELECT count(*) FROM app.notifications);","Contrôle final "+fixture),"0|0|0|0|0");
   console.log(fixture+" TESTS_OK (rollback, schéma final)");
  }
  await exerciseConcurrentAcceptance({query,openPsql});
  await exerciseConcurrentRoundTrip({query,openPsql});
  await exerciseConcurrentInstant({query,openPsql});
  await exerciseConcurrentSeries({query,openPsql});
  console.log(`Recette SQL pilote réussie : ${migrations.length} migrations, ${checked} scénarios métier avec rollback et quatre scénarios concurrents. Aucun compte, trajet ou envoi réel.`);
 } finally {
  if(/^[a-f0-9]{64}$/.test(id)){
   const removal=docker(["rm","-f",id],{timeout:15000});
   succeeded(removal,"Suppression du conteneur local");
  }
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
