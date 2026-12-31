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
