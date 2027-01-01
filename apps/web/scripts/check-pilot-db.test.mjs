import assert from "node:assert/strict";
import { test } from "node:test";
import { fixturePassed, planFixtures, REQUIRED_FIXTURES } from "./check-pilot-db.mjs";

const sentinel="psql:<stdin>:42: ERROR:  P0001: TESTS_OK\nLOCATION:  exec_stmt_raise, pl_exec.c:3921\n";
test("seule l'exception de rollback exacte émise par PostgreSQL est un succès",()=>{
 assert.equal(fixturePassed({status:3,stderr:sentinel}),true);
 for(const result of [
  {status:0,stderr:sentinel},{status:3,stderr:"ERROR:  P0004: assertion failed"},
  {status:3,stderr:"ERROR:  P0001: TESTS_OK supplément"},
  {status:3,stderr:"NOTICE:  TESTS_OK",stdout:sentinel},
  {status:3,stderr:sentinel+"ERROR:  23505: clé dupliquée\n"},
  {status:null,signal:"SIGTERM",stderr:sentinel},
  {status:3,error:new Error("Docker"),stderr:sentinel},
 ])assert.equal(fixturePassed(result),false);
});
test("la recette exige chaque fixture critique et la migration associée",()=>{
 const migrations=REQUIRED_FIXTURES.map(f=>f.slice(0,4)+"_migration.sql").reverse();
 const plan=planFixtures(migrations,[...REQUIRED_FIXTURES]);
 assert.deepEqual(plan.map(p=>p.fixture),[...REQUIRED_FIXTURES].sort());
 assert.throws(()=>planFixtures(migrations,REQUIRED_FIXTURES.slice(1)),/fixture/i);
 assert.throws(()=>planFixtures(migrations.slice(1),[...REQUIRED_FIXTURES]),/migration/i);
 assert.throws(()=>planFixtures([...migrations,migrations[0].replace("_migration","_duplicate")],[...REQUIRED_FIXTURES]),/migration/i);
});

import { rejectedConcurrentAcceptance } from "./check-pilot-db-concurrency.mjs";
test("le perdant de la course est rejeté pour offre indisponible, jamais pour timeout ou erreur aléatoire",()=>{
 const stderr="psql:<stdin>:6: ERROR:  P0001: Offre indisponible\n";
 assert.equal(rejectedConcurrentAcceptance({status:3,stderr}),true);
 for(const r of [{status:0,stderr},{status:3,stderr:"ERROR:  55P03: lock timeout"},{status:3,stderr:"ERROR:  P0001: Offre expirée"},{status:3,stderr:stderr+"ERROR:  23505: duplicate key\n"},{status:null,signal:"SIGTERM",stderr}])assert.equal(rejectedConcurrentAcceptance(r),false);
});

import { sameRoundTripReceipt } from "./check-pilot-db-round-trip.mjs";
test("les deux tentatives simultanées doivent restituer exactement les deux mêmes jetons distincts",()=>{
 const ok={status:0,stdout:"RV-2612-000042|"+ "a".repeat(24)+"|"+"b".repeat(24)+"\n"};
 assert.equal(sameRoundTripReceipt(ok,{...ok}),true);
 for(const r of [{...ok,status:3},{...ok,signal:"SIGTERM"},{...ok,error:new Error("Docker")},{...ok,stdout:ok.stdout.replace(/b{24}/,"c".repeat(24))},{...ok,stdout:ok.stdout+"résultat supplémentaire\n"},{...ok,stderr:"ERROR:  P4090: Tentative déjà utilisée"}])assert.equal(sameRoundTripReceipt(ok,r),false);
 const invalid={...ok,stdout:ok.stdout.replace(/b{24}/,"a".repeat(24))};
 assert.equal(sameRoundTripReceipt(invalid,invalid),false);
 assert.equal(sameRoundTripReceipt({...ok,stdout:""},{...ok,stdout:""}),false);
});

import { distinctInstantReceipts } from "./check-pilot-db-instant.mjs";
test("la concurrence entre deux vrais clients doit produire deux reçus différents et valides",()=>{
 const a={status:0,stdout:"RV-2612-000042|"+"a".repeat(24)+"\n"};
 const b={status:0,stdout:"RV-2612-000043|"+"b".repeat(24)+"\n"};
 assert.equal(distinctInstantReceipts(a,b),true);
 for(const invalid of [a,{...b,stdout:b.stdout.replace(/b{24}/,"a".repeat(24))},{...b,stdout:b.stdout.replace("000043","000042")},{...b,status:3},{...b,stderr:"ERROR:  55P03: lock timeout"},{...b,stdout:"autre format"},{...b,signal:"SIGTERM"},{...b,error:new Error("Docker")}])assert.equal(distinctInstantReceipts(a,invalid),false);
});

test("la recette de lancement exécute les six scénarios critiques de paiement et de commission",()=>{
 const payments=[
  "0064_pilot_checkout.sql",
  "0065_required_payment.sql",
  "0066_pilot_checkout_retry.sql",
  "0067_admin_pilot_payments.sql",
  "0068_commission_preview.sql",
  "0090_paid_waiting_preview.sql",
 ];
 const fixtures=[...new Set([...REQUIRED_FIXTURES,...payments])];
 const migrations=fixtures.map(f=>f.replace(/\.sql$/,"_migration.sql"));
 const plan=planFixtures(migrations,fixtures);
 for(const fixture of payments){
  assert.ok(plan.some(p=>p.fixture===fixture),"Scénario critique ignoré : "+fixture);
  assert.throws(()=>planFixtures(migrations,fixtures.filter(f=>f!==fixture)),/fixture/i);
 }
});

import { rejectedConcurrentSeries } from "./check-pilot-db-series.mjs";
test("le second UUID de série chevauchante est refusé pour P4129, jamais par timeout ni erreur générique",()=>{
 const ok={status:3,stderr:"psql:<stdin>:6: ERROR:  P4129: Série en chevauchement\n"};
 assert.equal(rejectedConcurrentSeries(ok),true);
 for(const r of [{...ok,status:0},{...ok,signal:"SIGTERM"},{...ok,error:new Error("Docker")},{...ok,stderr:"ERROR:  55P03: lock timeout"},{...ok,stderr:"ERROR:  P4090: Tentative déjà utilisée"},{...ok,stderr:ok.stderr+"ERROR:  P0001: autre"}]) assert.equal(rejectedConcurrentSeries(r),false);
});

test("la recette exige les deux scénarios de confidentialité des justificatifs",()=>{
 const docs=["0022_documents_chauffeur.sql","0070_vehicle_documents.sql"];
 const fixtures=[...new Set([...REQUIRED_FIXTURES,...docs])];
 const migrations=fixtures.map(f=>f.replace(/\.sql$/,"_migration.sql"));
 for(const fixture of docs){assert.ok(planFixtures(migrations,fixtures).some(p=>p.fixture===fixture));assert.throws(()=>planFixtures(migrations,fixtures.filter(f=>f!==fixture)),/fixture/i);}
});

import {MANIFEST as stackManifest,buildBatchRehearsal} from "./prepare-pilot-0129-0138.mjs";
test("la répétition groupée 0129–0138 est une transaction exacte, sans COMMIT ni cible commerciale",async()=>{
 assert.deepEqual(stackManifest.map(x=>x.name.slice(0,4)),["0129","0130","0131","0132","0133","0134","0135","0136","0137","0138"]);
 const sql=await buildBatchRehearsal({database:"relais_qa",mode:"rehearsal"});
 assert.match(sql,/current_database\(\).*relais_qa/);assert.match(sql,/LOCK TABLE app\.profiles/);assert.match(sql,/PILOT_BATCH_REHEARSED/);
 assert.equal((sql.match(/^BEGIN;$/gm)||[]).length,1);assert.equal((sql.match(/^ROLLBACK;$/gm)||[]).length,1);assert(!/^COMMIT;$/m.test(sql));
 for(const marker of ["P4129","admin_network_contacts","admin_review_driver_document","vehicle_document_compliance_v2","relais_pilot_batch_before","first_registered_on","target_email"])assert(sql.includes(marker),marker);
 assert(sql.indexOf("PILOT_BATCH_REHEARSED")>sql.indexOf("ROLLBACK;"));
});
test("la répétition ne peut être convertie en exécution ni viser la production",async()=>{
 await assert.rejects(buildBatchRehearsal({database:"relais",mode:"rehearsal"}),/base/i);
 await assert.rejects(buildBatchRehearsal({database:"relais_pilote",mode:"apply"}),/mode/i);
 await assert.rejects(buildBatchRehearsal({database:"relais_pilote",mode:"rehearsal",reader:async()=>Buffer.from("altéré")}),/empreinte/i);
 const sql=await buildBatchRehearsal({database:"relais_pilote",mode:"rehearsal"});
 assert.match(sql,/current_database\(\).*relais_pilote/);assert(!/^COMMIT;$/m.test(sql));
});
