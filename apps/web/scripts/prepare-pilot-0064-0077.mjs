// Fixed preparation module. It never creates a connection and has no CLI, build hook or auto-execution.
// A separate, explicitly authorised operator must create the client from validatePreparedTarget().
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {validatePilotTarget,CATALOG as priorCatalog,decideBatch as decidePrior} from './migrate-approved-pilot.mjs';
import {CATALOG as lastCatalog,decide as decideLast} from './migrate-approved-pilot-0062-0063.mjs';

export const MANIFEST=Object.freeze([
 ['0064_pilot_checkout.sql','59bf729e1dd5f2fd9c20a56bda1bdb2cf3f79973589ed2d9e8823d4c602db6e0'],
 ['0065_required_payment.sql','b81215a2b3c4c66324f17642af3b9bc46def0841858bc23f2b1fd008251a6a0f'],
 ['0066_pilot_checkout_retry.sql','135ad7be0ec05c5a778352e35c32eceb966d9a815dcd0979a8ca47dbc4a2c408'],
 ['0067_admin_pilot_payments.sql','ab2b53e105602517e5fb06d87948997c6a34349e188f6b816eb26cf1bd364f34'],
 ['0068_commission_preview.sql','1ff1f10654bfa9bcdca48c341abc618e49716dce446b790aaf0157fa687e6841'],
 ['0069_vehicle_inventory.sql','2f5e351af975ef4499085808f2a01fec5a6a35f7f3fea1cb206f053130f76670'],
 ['0070_vehicle_documents.sql','dc60f50d3ea5ce814863596e72dfe0c5cd31ab6ff7423582f842488c4713d9c4'],
 ['0071_vehicle_review.sql','d18096a4b7272c32fa0bf44275981319094a1ff6bc2c9b5b2d62e37249b4e946'],
 ['0072_vehicle_maintenance.sql','e40723c204bd8724a530fb38dd402c0f59d577154d96cdc8ff2e9a5a8c5ca8d4'],
 ['0073_fleet_teams.sql','e8469f5605f9e0889feba72a8edeafb16b8517728719ae0155d1edfabd800f06'],
 ['0074_fleet_management.sql','e8b52d648335d01239a0a34575ad7a2c6ea786a041c374ace4573f7fb413e0ea'],
 ['0075_fleet_vehicle_visibility.sql','87dcfe15f0eeb97283144e156dcedafca138b47399cccae6f6a84814c548e4fd'],
 ['0076_fleet_vehicle_proposals.sql','d8a207bc3a3a40b51ed90e5776f8a05191969ff23913e4915925657a6bcf139a'],
 ['0077_fleet_use_overview.sql','e46ce1463d4525770dc21e5f50047472248cae679f11b835d90ce5fcc945c7d4'],
].map(([name,sha256])=>Object.freeze({name,sha256})));
const database='relais_pilote';
const table=n=>`to_regclass('app.${n}') IS NOT NULL`;
const fn=s=>`to_regprocedure('app.${s}') IS NOT NULL`;
const column=(t,c)=>`EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=to_regclass('app.${t}') AND attname='${c}' AND NOT attisdropped)`;
const trigger=(t,n)=>`EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('app.${t}') AND tgname='${n}' AND NOT tgisinternal)`;
const funcs={
 m0064_table:table('pilot_checkout_attempts'),m0064_session_key:table('pilot_checkout_attempts_session_id_key'),m0064_snapshot:fn('pilot_checkout_snapshot(app.bookings)'),m0064_eligible:fn('pilot_checkout_eligible(app.bookings)'),m0064_read:fn('passenger_pilot_checkout(text)'),m0064_prepare:fn('passenger_prepare_pilot_checkout(text,text,integer,text)'),m0064_bind:fn('bind_pilot_checkout(uuid,text)'),m0064_confirm:fn('confirm_pilot_checkout(uuid,text,integer,text)'),
 m0065_policy:table('pilot_payment_policy'),m0065_required:fn('pilot_required_payment_state(app.bookings)'),m0065_state:fn('pilot_payment_state_by_ref(text)'),m0065_states:fn('pilot_payment_states(text[])'),m0065_public:fn('public_pilot_payment_state(text)'),m0065_guard:fn('guard_pilot_paid_departure()'),m0065_trigger:trigger('bookings','pilot_paid_departure'),
 m0066_attempt:column('pilot_checkout_attempts','attempt_no'),m0066_attempt_key:table('pilot_checkout_attempts_booking_id_attempt_no_key'),m0066_pending:table('pilot_checkout_one_pending'),m0066_paid:table('pilot_checkout_one_paid'),m0066_current:fn('pilot_checkout_current(uuid)'),
 m0066_retryable:`EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='app' AND p.proname='pilot_checkout_retryable' AND p.pronargs=2)`,
 m0067_admin:fn('admin_pilot_payments(text,integer,text)'),m0068_commission:fn('admin_commission_preview(text)'),
 m0069_table:table('vehicle_operations'),m0069_read:fn('my_vehicle_inventory()'),m0069_add:fn('add_inventory_vehicle(text,text,text,text,integer,integer)'),m0069_save:fn('save_vehicle_dates(uuid,integer,date,date,date)'),
 m0070_table:table('vehicle_documents'),m0070_prepare:fn('prepare_vehicle_document(uuid,text,text,text,integer,date)'),m0070_complete:fn('complete_vehicle_document(uuid,uuid,uuid,text)'),m0070_list:fn('vehicle_documents_for_driver(uuid)'),m0070_download:fn('vehicle_document_download_ref(uuid)'),
 m0071_note:column('vehicle_documents','review_note'),m0071_at:column('vehicle_documents','reviewed_at'),m0071_by:column('vehicle_documents','reviewed_by'),m0071_make:column('vehicle_documents','review_make'),m0071_model:column('vehicle_documents','review_model'),m0071_plate:column('vehicle_documents','review_plate'),m0071_current:fn('current_vehicle_document(uuid,text)'),m0071_review:fn('review_vehicle_document(uuid,uuid,uuid,uuid,boolean,text,text,text,text)'),m0071_compliance:fn('vehicle_document_compliance(uuid)'),
 m0072_events:table('vehicle_maintenance_events'),m0072_cancellations:table('vehicle_maintenance_cancellations'),m0072_add:fn('add_vehicle_maintenance(uuid,uuid,text,date,integer,integer,text)'),m0072_cancel:fn('cancel_vehicle_maintenance(uuid,uuid,text)'),m0072_log:fn('vehicle_maintenance_log(uuid,integer)'),
 m0073_refs:table('fleet_references'),m0073_fleets:table('fleets'),m0073_members:table('fleet_members'),m0073_invites:table('fleet_invites'),m0073_index:table('fleet_active_member'),m0073_ref:fn('fleet_reference()'),m0073_create:fn('create_fleet(text)'),m0073_invite:fn('invite_fleet_member(uuid,uuid)'),m0073_accept:fn('accept_fleet_invite(uuid)'),m0073_revoke:fn('revoke_fleet_invite(uuid)'),m0073_remove:fn('remove_fleet_member(uuid,uuid)'),m0073_read:fn('my_fleets()'),
 m0074_grants:table('fleet_manager_grants'),m0074_index:table('fleet_one_open_grant'),m0074_column:column('fleet_invites','manager_grant_id'),m0074_active:fn('fleet_grant_active(uuid)'),m0074_manager:fn('fleet_active_manager(uuid,uuid)'),m0074_propose:fn('propose_fleet_management(uuid,uuid)'),m0074_accept:fn('accept_fleet_management(uuid)'),m0074_end:fn('end_fleet_management(uuid)'),m0074_trigger_invites:trigger('fleet_manager_grants','fleet_end_manager_invites'),m0074_trigger_members:trigger('fleet_members','fleet_end_removed_member_grants'),
 m0075_shares:table('fleet_vehicle_shares'),m0075_index:table('fleet_vehicle_share_active'),m0075_share:fn('share_fleet_vehicle(uuid,uuid,uuid,uuid)'),m0075_revoke:fn('revoke_fleet_vehicle(uuid,uuid)'),m0075_directory:fn('fleet_vehicle_directory(uuid)'),m0075_member:trigger('fleet_members','fleet_revoke_removed_member_vehicles'),m0075_changed:trigger('vehicles','fleet_revoke_changed_vehicle_shares'),m0075_deleted:trigger('vehicles','fleet_revoke_deleted_vehicle_shares'),
 m0076_proposals:table('fleet_vehicle_use_proposals'),m0076_request_key:table('fleet_vehicle_use_proposals_owner_id_request_id_key'),m0076_overlap:fn('fleet_use_agenda_conflict(uuid,timestamptz,timestamptz)'),m0076_propose:fn('propose_fleet_vehicle_use(uuid,uuid,uuid,uuid,timestamptz,timestamptz)'),m0076_accept:fn('accept_fleet_vehicle_use(uuid,uuid)'),m0076_end:fn('end_fleet_vehicle_use(uuid,uuid)'),m0076_directory:fn('fleet_use_directory(uuid)'),m0076_share_trigger:trigger('fleet_vehicle_shares','fleet_end_revoked_share_use'),m0076_member_trigger:trigger('fleet_members','fleet_end_removed_recipient_use'),
 m0077_overview:fn('my_fleet_use_overview(text,integer)'),m0077_owner_index:table('fleet_vehicle_use_proposals_owner_id_starts_at_id_idx'),m0077_recipient_index:table('fleet_vehicle_use_proposals_recipient_id_starts_at_id_idx'),
};
export const MARKERS=Object.freeze(Object.keys(funcs));
export const CATALOG='SELECT current_database() AS database,\n'+MARKERS.map(k=>`${funcs[k]} AS ${k}`).join(',\n');
export const HISTORICAL_TABLES=Object.freeze(['profiles','drivers','clients','vehicles','bookings','booking_options','price_versions','shares','documents','ledger_accounts','ledger_transactions','ledger_entries','client_account_links']);
export const LOCK=`LOCK TABLE ${HISTORICAL_TABLES.map(t=>'app.'+t).join(', ')} IN SHARE MODE`;
export const PRESERVATION='SELECT '+HISTORICAL_TABLES.map(t=>`(SELECT count(*)::text FROM app.${t}) AS ${t}_count, (SELECT md5(coalesce(string_agg(md5(to_jsonb(r)::text),',' ORDER BY md5(to_jsonb(r)::text)),'')) FROM app.${t} r) AS ${t}_digest`).join(',\n');
const privateTables=['pilot_checkout_attempts','pilot_payment_policy','vehicle_operations','vehicle_documents','vehicle_maintenance_events','vehicle_maintenance_cancellations','fleet_references','fleets','fleet_members','fleet_invites','fleet_manager_grants','fleet_vehicle_shares','fleet_vehicle_use_proposals'];
const uniqueIndexes=['pilot_checkout_attempts_session_id_key','pilot_checkout_attempts_booking_id_attempt_no_key','pilot_checkout_one_pending','pilot_checkout_one_paid','fleet_active_member','fleet_one_open_grant','fleet_vehicle_share_active','fleet_vehicle_use_proposals_owner_id_request_id_key'];
const guardTriggers=[['bookings','pilot_paid_departure'],['fleet_manager_grants','fleet_end_manager_invites'],['fleet_members','fleet_end_removed_member_grants'],['fleet_members','fleet_revoke_removed_member_vehicles'],['vehicles','fleet_revoke_changed_vehicle_shares'],['vehicles','fleet_revoke_deleted_vehicle_shares'],['fleet_vehicle_shares','fleet_end_revoked_share_use'],['fleet_members','fleet_end_removed_recipient_use']];
export const SECURITY=`SELECT (SELECT count(*)=1 AND bool_and(singleton AND NOT required) FROM app.pilot_payment_policy) AS payment_off,
 (SELECT count(*)=${privateTables.length} AND bool_and(c.relrowsecurity AND NOT has_table_privilege('app_user',c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app' AND c.relname IN (${privateTables.map(t=>`'${t}'`).join(',')})) AS private_tables,
 (SELECT count(*)=${uniqueIndexes.length} AND bool_and(i.indisunique AND i.indisvalid AND i.indisready)
 FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app' AND c.relname IN (${uniqueIndexes.map(t=>`'${t}'`).join(',')})) AS indexes_valid,
 (SELECT count(*)=${guardTriggers.length} AND bool_and(t.tgenabled IN ('O','A'))
 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app' AND NOT t.tgisinternal AND (c.relname,t.tgname) IN (${guardTriggers.map(([r,t])=>`('${r}','${t}')`).join(',')})) AS guards_enabled`;

export function validatePreparedTarget(env){
 const url=validatePilotTarget(env);
 if(env.DATABASE_URL_UNPOOLED?.trim())validatePilotTarget({...env,DATABASE_URL:env.DATABASE_URL_UNPOOLED});
 if((env.NEON_AUTH_COOKIE_SECRET??'').trim().length<32)throw Error('Configuration pilote non conforme');
 if(['RELAIS_PILOT_CHECKOUT','RELAIS_PILOT_PHONE_AUTH','RELAIS_PILOT_MAGIC_LINK','RELAIS_PILOT_VEHICLE_DOCS'].some(k=>env[k]?.trim()&&!['0','false'].includes(env[k].trim()))
   ||['RELAIS_PILOT_STRIPE_RESTRICTED_KEY','RELAIS_PILOT_STRIPE_WEBHOOK_SECRET','NEON_STORAGE_ACCESS_KEY_ID','NEON_STORAGE_SECRET_ACCESS_KEY'].some(k=>env[k]?.trim()))throw Error('Intégrations pilote à maintenir désactivées');
 return url;
}
export async function readBatch(reader=readFile){
 const dir=new URL('../../../packages/db/migrations/',import.meta.url);
 return Promise.all(MANIFEST.map(async({name,sha256})=>{
  const bytes=await reader(new URL(name,dir));
  if(createHash('sha256').update(bytes).digest('hex')!==sha256)throw Error('Migration empreinte différente : '+name);
  const input=bytes.toString('utf8');
  if((input.match(/^BEGIN;[ \t]*$/gm)??[]).length!==1||(input.match(/^COMMIT;[ \t]*$/gm)??[]).length!==1||!input.trimEnd().endsWith('COMMIT;'))throw Error('Transaction externe non conforme : '+name);
  return {name,sha256,sql:input.replace(/^BEGIN;[ \t]*$/m,'').replace(/COMMIT;\s*$/,'')};
 }));
}
export function decide(state){
 if(state?.database!==database)throw Error('Base non conforme');
 if(MARKERS.every(k=>state[k]===true))return 'skip';
 if(MARKERS.every(k=>state[k]===false))return 'apply';
 throw Error('Lot partiel, aucune nouvelle migration automatique');
}
function samePreserved(a,b){
 return HISTORICAL_TABLES.every(t=>['count','digest'].every(s=>{
  const k=t+'_'+s;return typeof a?.[k]==='string'&&typeof b?.[k]==='string'&&a[k]===b[k];
 }));
}
const row=async(client,sql)=>(await client.query(sql)).rows[0];

/** No network here. The caller must connect using the validated target, in a distinct approved operation.
 * rehearsal always rolls back; apply is only for an explicitly authorised execution. The parameter
 * is a safety gate, not evidence that the owner granted permission. */
export async function runPreparedBatch(client,{env,mode,approval}={}){
 validatePreparedTarget(env??{});
 if(!['rehearsal','apply'].includes(mode))throw Error('Mode non conforme');
 if(mode==='apply'&&approval!=='PREVIEW_RELAIS_PILOTE_0064_0077')throw Error('Autorisation explicite du lot requise');
 const files=await readBatch();let stage='précontrôle',transaction=false,committing=false;
 try{
  await client.query('BEGIN');transaction=true;
  await client.query("SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='60s';");
  await client.query("SELECT pg_advisory_xact_lock(hashtext('relais-pilote-0064-0077'))");
  if(decidePrior(await row(client,priorCatalog))!=='skip'||decideLast(await row(client,lastCatalog))!=='skip')throw Error('Migrations antérieures manquantes');
  await client.query(LOCK);
  const plan=decide(await row(client,CATALOG));
  const before=await row(client,PRESERVATION);
  if(plan==='apply')for(const file of files){stage=file.name;await client.query(file.sql);}
  stage='contrôle final';
  const after=await row(client,PRESERVATION),security=await row(client,SECURITY);
  if(decide(await row(client,CATALOG))!=='skip'||!samePreserved(before,after)||security?.payment_off!==true||security.private_tables!==true||security.indexes_valid!==true||security.guards_enabled!==true)throw Error('Contrôle final incomplet');
  if(mode==='rehearsal')await client.query('ROLLBACK');
  else {committing=true;await client.query('COMMIT');}
  transaction=false;
  return {outcome:plan==='skip'?'already-present':mode==='rehearsal'?'rehearsed':'applied',migrations:files.length,preserved:true,paymentRequired:false};
 }catch{
  if(committing)throw Error('Résultat du COMMIT incertain : vérifier le catalogue, ne pas relancer.');
  if(transaction){try{await client.query('ROLLBACK')}catch{throw Error('Transaction interrompue : vérifier le catalogue avant reprise.');}}
  throw Error('Migration pilote annulée à '+stage+'. Aucun lot partiel validé.');
 }
}
