import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {Client,neonConfig} from '@neondatabase/serverless';
import {validatePilotTarget,unwrapMigration,CATALOG as previousCatalog,decideBatch as decidePrevious} from './migrate-approved-pilot.mjs';
export const FILES=['0062_network_reprice_consent.sql','0063_network_reprice_replacement.sql'];
const database='relais_pilote';
const markers=['consents','consent_fn','replacements','replace_fn','fingerprint','fingerprint_fn'];
export const CATALOG=`SELECT current_database() AS database,
 to_regclass('app.network_quote_reprice_consents') IS NOT NULL AS consents,
 to_regprocedure('app.passenger_consent_network_reprice(text,uuid,bigint,integer)') IS NOT NULL AS consent_fn,
 to_regclass('app.network_quote_replacements') IS NOT NULL AS replacements,
 to_regprocedure('app.admin_replace_network_reprice(text,uuid,bigint,integer)') IS NOT NULL AS replace_fn,
 EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('app.network_quote_reprice_consents') AND attname='agreement_fingerprint' AND NOT attisdropped) AS fingerprint,
 to_regprocedure('app.network_reprice_fingerprint(uuid)') IS NOT NULL AS fingerprint_fn`;
const COUNTS='SELECT (SELECT count(*)::text FROM app.profiles) AS profiles,(SELECT count(*)::text FROM app.drivers) AS drivers,(SELECT count(*)::text FROM app.bookings) AS bookings';
export function decide(state){
 if(state.database!==database)throw Error('Base non conforme');
 if(markers.every(k=>state[k]===true))return 'skip';
 if(markers.every(k=>state[k]===false))return 'apply';
 throw Error('Lot partiel, aucune nouvelle migration automatique');
}
export async function batch(){
 const dir=new URL('../../../packages/db/migrations/',import.meta.url);
 return Promise.all(FILES.map(async name=>({name,sql:unwrapMigration(await readFile(new URL(name,dir),'utf8'))})));
}
export async function migrate(client){
 let current='précontrôle';await client.query('BEGIN');
 try{
  await client.query("SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='60s';");
  await client.query("SELECT pg_advisory_xact_lock(hashtext('relais-pilote-0062-0063'))");
  if(decidePrevious((await client.query(previousCatalog)).rows[0])!=='skip')throw Error('Migrations antérieures manquantes');
  const before=(await client.query(COUNTS)).rows[0];
  const plan=decide((await client.query(CATALOG)).rows[0]);
  if(plan==='skip'){await client.query('COMMIT');console.log('Pilote : migrations 0062–0063 déjà présentes.');return 'skip';}
  for(const file of await batch()){current=file.name;await client.query(file.sql);console.log('Migration pilote préparée : '+file.name);}
  current='contrôle final';const after=(await client.query(COUNTS)).rows[0];
  if(decide((await client.query(CATALOG)).rows[0])!=='skip'||JSON.stringify(before)!==JSON.stringify(after))throw Error('Contrôle final incomplet ou compteurs différents');
  await client.query('COMMIT');console.log('Pilote : migrations 0062–0063 validées dans une seule transaction ; profils, chauffeurs et courses conservés.');return 'applied';
 }catch(e){try{await client.query('ROLLBACK')}catch{};throw Error('Migration pilote annulée à '+current+' ('+(e.code??'contrôle')+'). Aucun lot partiel validé.');}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 let client;
 try{const connectionString=validatePilotTarget(process.env);if(typeof WebSocket!=='undefined')neonConfig.webSocketConstructor=WebSocket;client=new Client({connectionString});await client.connect();await migrate(client);}
 catch(e){console.error('Déploiement pilote bloqué : '+(typeof e.message==='string'&&e.message.startsWith('Migration pilote annulée')?e.message:'connexion ou configuration non conforme'));process.exitCode=1;}
 finally{if(client)try{await client.end()}catch{}}
}
