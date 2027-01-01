// Rollback-only rehearsal. It has no connection, CLI, apply mode or deployment hook.
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
export const MANIFEST=Object.freeze([
  [
    "0129_series_overlap_guard.sql",
    "0cbfa0b085e702864956659beb8a41ca49522ccb"
  ],
  [
    "0130_admin_network_contacts.sql",
    "9a3d259b6a31ba62792168922d5acb51bdeb5158"
  ],
  [
    "0131_admin_network_invites.sql",
    "e1254bf499a7519ab643fe44d59a4a6730c23ede"
  ],
  [
    "0132_admin_network_assistance.sql",
    "b2c03e4b12faa45f7e456e57e004efa5fff880ac"
  ],
  [
    "0133_admin_network_referrers.sql",
    "6ae946fb759fdf4cbab7bf7c9e726437b50e4919"
  ],
  [
    "0134_admin_network_operators.sql",
    "6ce39b416eb1f4d595c470c37c35a889a434a857"
  ],
  [
    "0135_admin_network_drivers.sql",
    "e267c1b4588f4083b667495e71d13c11efacfdc4"
  ],
  [
    "0136_admin_network_business.sql",
    "0f84fda560ccfed7adf3199dff6c5629ea7509df"
  ],
  [
    "0137_driver_document_review_guard.sql",
    "38c874531ca8622c3f2dbe761b1753369e694175"
  ],
  [
    "0138_vehicle_first_inspection_due.sql",
    "7295a0d19d3d5ded6a9437116a459310dbaa34be"
  ]
].map(([name,gitBlobSha])=>Object.freeze({name,gitBlobSha})));
const dir=new URL("../../../packages/db/migrations/",import.meta.url);
const table=name=>`to_regclass('app.${name}') IS NOT NULL`;
const fn=signature=>`to_regprocedure('app.${signature}') IS NOT NULL`;
const column=(t,c)=>`EXISTS(SELECT 1 FROM pg_catalog.pg_attribute WHERE attrelid=to_regclass('app.${t}') AND attname='${c}' AND NOT attisdropped)`;
const baseline=`(SELECT count(*) FROM pg_catalog.pg_enum e JOIN pg_catalog.pg_type t ON t.oid=e.enumtypid JOIN pg_catalog.pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='app' AND t.typname='ride_platform' AND e.enumlabel IN ('city_airport_taxis','airports_taxi_transfers'))=2 AND ${table("booking_series")} AND ${table("driver_invites")} AND ${table("vehicle_documents")} AND ${fn("vehicle_document_compliance(uuid)")}`;
export const MARKERS=Object.freeze([
 "COALESCE(position('P4129' in pg_get_functiondef(to_regprocedure('app.public_booking_series(uuid,uuid,text,text,jsonb)')))>0,false)",
 table("admin_network_contacts"),fn("admin_add_network_contact(text,text,text,text,text,text,text)"),
 column("admin_network_contacts","revision"),column("driver_invites","network_contact_id"),column("driver_invites","target_email"),fn("admin_prepare_network_driver_invite(uuid)"),
 column("admin_network_contacts","assistance_company_id"),fn("admin_activate_network_assistance(uuid,uuid,integer,integer,text)"),
 column("admin_network_contacts","referrer_partner_id"),fn("admin_create_network_referrer(uuid,uuid,uuid,text,integer)"),
 column("admin_network_contacts","operator_platform"),fn("admin_set_network_operator(uuid,uuid,text,text)"),
 column("admin_network_contacts","linked_driver_id"),fn("admin_set_network_driver(uuid,uuid,uuid)"),
 column("admin_network_contacts","linked_business_org_id"),column("admin_network_contacts","network_link_state"),fn("admin_set_network_business(uuid,uuid,uuid)"),
 fn("admin_review_driver_document(uuid,uuid,text,boolean,text)"),
 column("vehicle_documents","first_registered_on"),column("vehicle_documents","registration_verified_at"),column("vehicle_documents","registration_verified_by"),
 fn("confirm_vehicle_registration_date(uuid,uuid,uuid,uuid,date,text,text,text)"),fn("vehicle_document_compliance_v2(uuid)")
]);
export const HISTORY=Object.freeze(["profiles","drivers","vehicles","bookings","notifications","driver_invites","driver_invite_claims","driver_documents","vehicle_documents","assistance_companies","partners","business_orgs","booking_series","ledger_transactions","audit_logs","passenger_booking_accounts","pilot_checkout_attempts"]);
const exclusions={driver_invites:["network_contact_id","target_email"],vehicle_documents:["first_registered_on","registration_verified_by","registration_verified_at"]};
const oldRow=t=>exclusions[t]?`(to_jsonb(r)-ARRAY[${exclusions[t].map(x=>"'"+x+"'").join(",")}])::text`:"to_jsonb(r)::text";
const snapshot="SELECT "+HISTORY.map(t=>`(SELECT jsonb_build_array(count(*),md5(coalesce(string_agg(md5(${oldRow(t)}),',' ORDER BY md5(${oldRow(t)})),''))) FROM app.${t} r) AS ${t}`).join(",\n");
const paymentOff="(SELECT count(*)=1 AND bool_and(singleton AND NOT required) FROM app.pilot_payment_policy)";
const safeNew=`(SELECT relrowsecurity FROM pg_catalog.pg_class WHERE oid=to_regclass('app.admin_network_contacts'))
 AND NOT has_table_privilege('app_user','app.admin_network_contacts','INSERT,UPDATE,DELETE')
 AND NOT has_function_privilege('app_user','app.confirm_vehicle_registration_date(uuid,uuid,uuid,uuid,date,text,text,text)','EXECUTE')`;
function guard(database,phase){
 const present=MARKERS.map(m=>"("+m+")").join(" OR ");
 const reason=phase==="before"?"Lot déjà présent ou partiel":"Rollback du lot non confirmé";
 return `DO $relais_guard$
BEGIN
 IF current_database() <> '${database}' THEN RAISE EXCEPTION 'Base non conforme'; END IF;
 IF NOT (${baseline}) THEN RAISE EXCEPTION 'Schéma 0128 non confirmé'; END IF;
 IF (${present}) THEN RAISE EXCEPTION '${reason}'; END IF;
END $relais_guard$;`;
}
export async function buildBatchRehearsal({database,mode,reader=readFile}={}){
 if(mode!=="rehearsal")throw Error("Mode non conforme : seule la répétition est disponible");
 if(database!=="relais_qa"&&database!=="relais_pilote")throw Error("Base non conforme");
 const ddl=[];
 for(const entry of MANIFEST){
  const bytes=Buffer.from(await reader(new URL(entry.name,dir)));
  const blob=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
  if(blob!==entry.gitBlobSha)throw Error("Migration empreinte différente : "+entry.name);
  const input=bytes.toString("utf8");
  if((input.match(/^BEGIN;[ \t]*$/gm)??[]).length!==1||(input.match(/^COMMIT;[ \t]*$/gm)??[]).length!==1||!input.trimEnd().endsWith("COMMIT;"))throw Error("Transaction externe non conforme : "+entry.name);
  ddl.push(input.replace(/^BEGIN;[ \t]*$/m,"").replace(/COMMIT;\s*$/,""));
 }
 return [
  "BEGIN;",
  "SET LOCAL lock_timeout='10s'; SET LOCAL statement_timeout='60s';",
  guard(database,"before"),
  "DO $lock$ BEGIN PERFORM pg_advisory_xact_lock(hashtext('relais-pilote-0129-0138')); END $lock$;",
  "LOCK TABLE "+HISTORY.map(t=>"app."+t).join(", ")+" IN SHARE MODE;",
  `DO $pay$ BEGIN IF NOT ${paymentOff} THEN RAISE EXCEPTION 'Paiement pilote non désactivé'; END IF; END $pay$;`,
  "CREATE TEMP TABLE relais_pilot_batch_before ON COMMIT DROP AS "+snapshot+";",
  ...ddl,
  `DO $verify$
BEGIN
 IF current_database() <> '${database}' THEN RAISE EXCEPTION 'Base non conforme'; END IF;
 ${MARKERS.map((m,i)=>"IF NOT ("+m+") THEN RAISE EXCEPTION 'Lot incomplet, marqueur "+(i+1)+"'; END IF;").join("\n ")} 
 IF NOT (${safeNew}) OR NOT ${paymentOff} THEN RAISE EXCEPTION 'Protections non confirmées'; END IF;
 IF EXISTS(SELECT 1 FROM app.admin_network_contacts) OR EXISTS(SELECT 1 FROM app.driver_invites WHERE network_contact_id IS NOT NULL OR target_email IS NOT NULL)
 OR EXISTS(SELECT 1 FROM app.vehicle_documents WHERE first_registered_on IS NOT NULL OR registration_verified_at IS NOT NULL OR registration_verified_by IS NOT NULL) THEN
 RAISE EXCEPTION 'Données nouvelles inattendues'; END IF;
 IF EXISTS(SELECT 1 FROM (${snapshot}) post CROSS JOIN pg_temp.relais_pilot_batch_before pre WHERE to_jsonb(post) IS DISTINCT FROM to_jsonb(pre)) THEN
 RAISE EXCEPTION 'Historique modifié'; END IF;
END $verify$;`,
  "ROLLBACK;",
  guard(database,"after"),
  "SELECT 'PILOT_BATCH_REHEARSED';"
 ].join("\n");
}
