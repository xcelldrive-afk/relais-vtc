// Optional local-only integration rehearsal. PGlite is installed in a separate temporary directory.
// No Neon client is instantiated, no network connection, no user data, no environment credentials.
import assert from 'node:assert/strict';
import {mkdtemp,readdir,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {runPreparedBatch,CATALOG,decide,PRESERVATION,SECURITY} from './prepare-pilot-0064-0077.mjs';
const root=process.argv[2];if(!root)throw Error('Indiquer le répertoire local du paquet @electric-sql/pglite');
const mod=p=>import(pathToFileURL(resolve(root,'dist',p)).href);
const {PGlite}=await mod('index.js'),{pgcrypto}=await mod('contrib/pgcrypto.js'),{unaccent}=await mod('contrib/unaccent.js');
const migrations=new URL('../../../packages/db/migrations/',import.meta.url),fixtures=new URL('../../../packages/db/tests/',import.meta.url);
const host='ep-long-lake-bhsad0jq.c-10.eu-central-1.aws.neon.tech';
const auth='https://ep-long-lake-bhsad0jq.neonauth.c-10.eu-central-1.aws.neon.tech/relais/auth';
// Deliberately fictitious URL: only passed to destination validator, never to a network client.
const env={VERCEL:'1',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'release/pilote-chauffeurs-v1',RELAIS_PILOT:'1',RELAIS_PILOT_DB_HOST:host,RELAIS_PILOT_DB_NAME:'relais_pilote',RELAIS_PILOT_AUTH_URL:auth,NEON_AUTH_BASE_URL:auth,DATABASE_URL:`postgresql://fixture:fixture@${host}/relais_pilote`,NEON_AUTH_COOKIE_SECRET:'fixture-only-not-a-real-secret-123456'};
async function baseline(db,through){
 await db.exec(`CREATE DOMAIN public.geography AS text;
 CREATE FUNCTION public.ST_MakePoint(float8,float8) RETURNS text LANGUAGE sql IMMUTABLE AS $$SELECT $1::text||','||$2::text$$;
 CREATE FUNCTION public.ST_SetSRID(text,int) RETURNS text LANGUAGE sql IMMUTABLE AS $$SELECT $1$$;
 CREATE FUNCTION public.ST_DWithin(geography,geography,float8) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$SELECT true$$;`);
 for(const file of (await readdir(migrations)).sort().filter(f=>f.endsWith('.sql')&&Number(f.slice(0,4))<=through)){
  let sql=(await readFile(new URL(file,migrations),'utf8')).replace(/CREATE EXTENSION IF NOT EXISTS postgis;/gi,'').replace(/geography\(Point,\s*4326\)/gi,'geography').replace(/CREATE INDEX ON app.bookings USING gist \(pickup_point\);/gi,'');
  try{for(const m of sql.matchAll(/ALTER TYPE[^;]+ADD VALUE[^;]+;/gi))await db.exec(m[0]);sql=sql.replace(/ALTER TYPE[^;]+ADD VALUE[^;]+;/gi,'');await db.exec(sql);}catch(e){throw Error(`Fixture migration ${file}: ${e.message}`);}
 }
}
const tmp=await mkdtemp(join(tmpdir(),'relais-pglite-0064-0077-'));
let db=new PGlite(tmp);await db.waitReady;await db.exec('CREATE DATABASE relais_pilote');await db.close();
db=new PGlite(tmp,{database:'relais_pilote',extensions:{pgcrypto,unaccent}});await db.waitReady;
try{
 assert.equal((await db.query('SELECT current_database() AS database')).rows[0].database,'relais_pilote');
 await baseline(db,63);
 console.log('Baseline locale 0001–0063 installée (PostGIS simulé).');
 const client={query:async sql=>{const r=await db.exec(sql);return r.at(-1)??{rows:[]};}};
 const run=mode=>runPreparedBatch(client,{env,mode,...(mode==='apply'?{approval:'PREVIEW_RELAIS_PILOTE_0064_0077'}:{})});
 // Data intentionally fictitious, including a historical balanced test ledger.
 await db.exec(`BEGIN;
 INSERT INTO app.profiles(id,display_name,role) VALUES('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Chauffeur fixture','driver'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','Second fixture','driver');
 INSERT INTO app.drivers(id,slug,company_name,status) VALUES('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','fixture-avant','Société fictive','verified'),('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','fixture-b','Société B fictive','pending');
 INSERT INTO app.clients(id,owner_driver_id,full_name) VALUES('cccccccc-cccc-4ccc-8ccc-cccccccccccc','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Client fictif');
 INSERT INTO app.vehicles(driver_id,make,model,plate,is_active) VALUES('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Tesla','Y','AA-123-BB',true);
 INSERT INTO app.bookings(id,owner_driver_id,client_id,reference,source,pickup_at,pickup_address,dropoff_address) VALUES('dddddddd-dddd-4ddd-8ddd-dddddddddddd','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','cccccccc-cccc-4ccc-8ccc-cccccccccccc','RV-FIXTURE','own',now()+interval '2 days','Gare fictive','Aéroport fictif');
 INSERT INTO app.price_versions(booking_id,total_cents,created_by) VALUES('dddddddd-dddd-4ddd-8ddd-dddddddddddd',4321,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
 INSERT INTO app.documents(booking_id,kind,issuer_driver_id,recipient_label,number,title,amount_cents,vat_bp,test_mode) VALUES('dddddddd-dddd-4ddd-8ddd-dddddddddddd','devis','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Client fictif','FIXTURE-001','Devis fictif',4321,1000,true);
 INSERT INTO app.ledger_accounts(id,kind,owner_id) VALUES('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','driver_earnings','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),('ffffffff-ffff-4fff-8fff-ffffffffffff','client_receivable',NULL);
 INSERT INTO app.ledger_transactions(id,idempotency_key,booking_id,label,test_mode) VALUES('11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa','fixture-ledger','dddddddd-dddd-4ddd-8ddd-dddddddddddd','Écriture fictive',true);
 INSERT INTO app.ledger_entries(transaction_id,account_id,amount_cents) VALUES('11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',-4321),('11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa','ffffffff-ffff-4fff-8fff-ffffffffffff',4321);
 COMMIT;`);
 const initial=(await db.query(PRESERVATION)).rows[0];
 assert.equal(initial.profiles_count,'2');assert.equal(initial.bookings_count,'1');assert.equal(initial.ledger_entries_count,'2');
 assert.equal(decide((await db.query(CATALOG)).rows[0]),'apply');
 // Real catalog detection of an incomplete 0064; existing partial object is left untouched.
 await db.exec('CREATE TABLE app.pilot_checkout_attempts (id uuid)');
 await assert.rejects(run('rehearsal'),/annulée/);
 assert.equal((await db.query("SELECT to_regclass('app.pilot_checkout_attempts') IS NOT NULL AS present")).rows[0].present,true);
 await db.exec('DROP TABLE app.pilot_checkout_attempts');
 const interrupted={query:async sql=>{if(sql.startsWith('-- Lecture seule, sur règlement pilote validé.'))throw Error('Fixture: interruption volontaire du lot 0068');return client.query(sql);}};
 await assert.rejects(runPreparedBatch(interrupted,{env,mode:'apply',approval:'PREVIEW_RELAIS_PILOTE_0064_0077'}),/0068/);
 assert.equal(decide((await db.query(CATALOG)).rows[0]),'apply');
 assert.deepEqual((await db.query(PRESERVATION)).rows[0],initial);
 console.log('Interruption simulée au milieu du lot : rollback complet.');
 assert.equal((await run('rehearsal')).outcome,'rehearsed');
 assert.equal(decide((await db.query(CATALOG)).rows[0]),'apply');
 assert.deepEqual((await db.query(PRESERVATION)).rows[0],initial);
 console.log('Répetition des 14 migrations : rollback intégral, données fictives inchangées.');
 assert.equal((await run('apply')).outcome,'applied');
 assert.equal(decide((await db.query(CATALOG)).rows[0]),'skip');
 assert.deepEqual((await db.query(PRESERVATION)).rows[0],initial);
 assert.deepEqual((await db.query(SECURITY)).rows[0],{payment_off:true,private_tables:true,indexes_valid:true,guards_enabled:true});
 await db.exec('ALTER TABLE app.bookings DISABLE TRIGGER pilot_paid_departure');
 await assert.rejects(run('rehearsal'),/annulée/);
 assert.equal((await db.query(SECURITY)).rows[0].guards_enabled,false);
 await db.exec('ALTER TABLE app.bookings ENABLE TRIGGER pilot_paid_departure');
 assert.equal((await run('apply')).outcome,'already-present');
 assert.deepEqual((await db.query(PRESERVATION)).rows[0],initial);
 console.log('Application et rejeu STRICTEMENT locaux : 14 migrations, profils/chauffeurs/courses/clients/véhicule/prix/document/registre inchangés, RLS et paiement obligatoire inactif.');
}finally{await db.close();}
const db2=new PGlite({extensions:{pgcrypto,unaccent}});await db2.waitReady;
try{
 await baseline(db2,77);
 for(const file of (await readdir(fixtures)).filter(f=>/^00(6[4-9]|7[0-7])_/.test(f)).sort()){
  try{await db2.exec(await readFile(new URL(file,fixtures),'utf8'));throw Error('Missing test sentinel');}
  catch(e){if(e.message!=='TESTS_OK')throw Error('Fixture '+file+': '+e.message);console.log(file,'TESTS_OK');}
 }
}finally{await db2.close();}
console.log('RECETTE LOCALE OK. Aucune base distante utilisée.');
