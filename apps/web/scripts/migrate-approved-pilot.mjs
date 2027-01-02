// One fixed, explicitly requested pilot schema batch. No credentials printed, no dynamic migrations.
import {readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {Client,neonConfig} from '@neondatabase/serverless';
const host='ep-long-lake-bhsad0jq.c-10.eu-central-1.aws.neon.tech';
const database='relais_pilote';
const auth='https://ep-long-lake-bhsad0jq.neonauth.c-10.eu-central-1.aws.neon.tech/relais/auth';
export const MIGRATIONS=Array.from({length:12},(_,i)=>`m00${50+i}`);
export function validatePilotTarget(env){
 let url;try{url=new URL(env.DATABASE_URL)}catch{throw Error('Connexion pilote absente ou invalide');}
 if(env.VERCEL!=='1'||env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='release/pilote-chauffeurs-v1'||env.RELAIS_PILOT!=='1'||env.RELAIS_PILOT_DB_HOST!==host||env.RELAIS_PILOT_DB_NAME!==database||env.RELAIS_PILOT_AUTH_URL!==auth||env.NEON_AUTH_BASE_URL!==auth||!['postgresql:','postgres:'].includes(url.protocol)||url.hostname.replace(/-pooler(?=\.)/,'')!==host||url.pathname!==`/${database}`||['STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY','BREVO_API_KEY','CRON_SECRET'].some(k=>env[k]?.trim()))throw Error('Destination non conforme au pilote approuvé. Aucune migration.');
 return env.DATABASE_URL;
}
export function unwrapMigration(sql){
 if(!/^BEGIN;\s*$/m.test(sql)||!/^COMMIT;\s*$/m.test(sql)||!/^COMMIT;\s*$/m.test(sql.slice(sql.lastIndexOf('COMMIT;')))||!sql.trimEnd().endsWith('COMMIT;'))throw Error('Transaction externe manquante');
 return sql.replace(/^BEGIN;[ \t]*$/m,'').replace(/COMMIT;\s*$/,'');
}
export async function readBatch(){
 const dir=new URL('../../../packages/db/migrations/',import.meta.url),files=(await readdir(dir)).filter(n=>/^00(5[0-9]|6[01])_.*\.sql$/.test(n)).sort();
 if(files.length!==12||files.some((n,i)=>`m${n.slice(0,4)}`!==MIGRATIONS[i]))throw Error('Lot pilote incomplet');
 return Promise.all(files.map(async name=>({name,sql:unwrapMigration(await readFile(new URL(name,dir),'utf8'))})));
}
export function decideBatch(state){
 if(state.database!==database||state.baseline!==true)throw Error('Base pilote ou version de départ non conforme');
 if(MIGRATIONS.every(k=>state[k]===true))return 'skip';
 if(MIGRATIONS.every(k=>state[k]===false))return 'apply';
 throw Error('Lot partiel, aucune nouvelle migration automatique');
}
export const CATALOG=`SELECT current_database() AS database,
 to_regclass('app.business_quote_responses') IS NOT NULL AND to_regclass('app.bookings') IS NOT NULL AS baseline,
 to_regprocedure('app.admin_public_reservation_by_reference(text)') IS NOT NULL AS m0050,
 coalesce((SELECT position('commission_bp = 0' in pg_get_constraintdef(oid))>0 FROM pg_constraint WHERE conrelid='app.shares'::regclass AND conname='shares_commission_bp_check'),false) AS m0051,
 to_regclass('app.client_account_links') IS NOT NULL AND to_regclass('app.client_account_invites') IS NOT NULL AS m0052,
 coalesce(position('linkedAccountId' in pg_get_functiondef(to_regprocedure('app.public_booking_request(jsonb)')))>0,false) AS m0053,
 to_regprocedure('app.invite_client_account_v2(uuid,text,text)') IS NOT NULL AS m0054,
 to_regclass('app.booking_dispatch_commission_choices') IS NOT NULL AS m0055,
 to_regclass('app.passenger_booking_accounts') IS NOT NULL AS m0056,
 to_regclass('app.booking_network_preferences') IS NOT NULL AS m0057,
 to_regclass('app.network_quote_rounds') IS NOT NULL AND to_regclass('app.network_quote_invites') IS NOT NULL AS m0058,
 to_regclass('app.network_quote_publications') IS NOT NULL AS m0059,
 to_regclass('app.network_quote_reviews') IS NOT NULL AS m0060,
 to_regclass('app.network_quote_finalizations') IS NOT NULL AS m0061`;
export async function migrate(client){
 let current='précontrôle';await client.query('BEGIN');
 try{
  await client.query("SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='60s';");
  await client.query("SELECT pg_advisory_xact_lock(hashtext('relais-pilote-0050-0061'))");
  const state=(await client.query(CATALOG)).rows[0];const plan=decideBatch(state);
  if(plan==='skip'){await client.query('COMMIT');console.log('Pilote : les 12 migrations sont déjà présentes.');return 'skip';}
  for(const file of await readBatch()){current=file.name;await client.query(file.sql);console.log('Migration pilote préparée : '+file.name);}
  current='contrôle final';if(decideBatch((await client.query(CATALOG)).rows[0])!=='skip')throw Error('Contrôle final incomplet');
  await client.query('COMMIT');console.log('Pilote : 12 migrations validées dans une seule transaction.');return 'applied';
 }catch(e){try{await client.query('ROLLBACK')}catch{};throw Error('Migration pilote annulée à '+current+' ('+(e.code??'contrôle')+'). Aucun lot partiel validé.');}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 let client;
 try{const connectionString=validatePilotTarget(process.env);if(typeof WebSocket!=='undefined')neonConfig.webSocketConstructor=WebSocket;client=new Client({connectionString});await client.connect();await migrate(client);}
 catch(e){console.error('Déploiement pilote bloqué : '+(typeof e.message==='string'&&e.message.startsWith('Migration pilote annulée')?e.message:'connexion ou configuration non conforme'));process.exitCode=1;}
 finally{if(client)try{await client.end()}catch{}}
}
