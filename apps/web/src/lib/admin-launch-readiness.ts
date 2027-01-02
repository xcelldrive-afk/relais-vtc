import "server-only";
import {withUser} from "@/lib/db";
import {qaPilotEnvironment} from "@/lib/orders/qa-dispatch";
import {isAccountBookingEnabled,pilotStorageErrors} from "@/lib/pilot-config";
import {isPilotCheckoutEnabled} from "@/lib/payments/pilot-checkout";
type Env=Record<string,string|undefined>;
export const LAUNCH_STATES={present:"Présent (schéma)",configured:"Réglages présents",missing:"Manquant",disabled:"Désactivé",unknown:"Non vérifié",blocked:"Bloqué"} as const;
export type LaunchState=keyof typeof LAUNCH_STATES;
export type LaunchRow={key:string;label:string;state:LaunchState;detail:string};
export type LaunchReadiness={isolation:LaunchRow;schema:LaunchRow[];settings:LaunchRow[]};
const schemaLabels={
 account:"Compte passager et anti-doublon",
 roundTrips:"Allers-retours",
 series:"Réservations répétées",
 business:"Entreprise et file opérationnelle",
 network:"Répertoire administratif et rattachements",
 catalog:"Catalogue des plateformes",
 driverDocuments:"Justificatifs chauffeur et contrôle des versions",
 vehicleDocuments:"Justificatifs véhicule et premier contrôle technique",
 gps:"GPS et sonneries de test",
 payment:"Tables de paiement simulé"
} as const;
type SchemaKey=keyof typeof schemaLabels;
const keys=Object.keys(schemaLabels) as SchemaKey[];
const stateRow=(key:string,label:string,state:LaunchState,detail:string):LaunchRow=>({key,label,state,detail});
const present=(env:Env,key:string)=>Boolean(env[key]?.trim());
const settings=(env:Env,isolated:boolean):LaunchRow[]=>{
 const status=(enabled:boolean):LaunchState=>isolated?(enabled?"configured":"disabled"):"unknown";
 const hasStorage=pilotStorageErrors(env).length===0;
 const google=present(env,"GOOGLE_ROUTES_API_KEY")||present(env,"GOOGLE_MAPS_API_KEY");
 const transport=env.RELAIS_PILOT_TRANSPORT_LOOKUP==="1";
 const flight=transport&&(present(env,"RELAIS_PILOT_FLIGHTBYTE_KEY")||present(env,"RELAIS_PILOT_AIRLABS_KEY"));
 const rail=transport&&(present(env,"RELAIS_PILOT_SNCF_KEY")||env.RELAIS_PILOT_SNCF_OPEN_DATA==="1");
 const ai=env.RELAIS_PILOT_MISTRAL_INTAKE==="1"&&present(env,"MISTRAL_API_KEY");
 return [
 stateRow("account_flag","Historique autonome du passager",status(isAccountBookingEnabled(env)),"Réglage seulement ; connexion et réservation sur téléphone à vérifier."),
 stateRow("storage","Stockage privé des justificatifs",status(hasStorage),"Région, seau et endpoint de branche pilote attendus. Aucun fichier n’a été lu, envoyé ou supprimé par ce diagnostic."),
 stateRow("driver_docs_upload","Autorisation de dépôt chauffeur",status(hasStorage&&env.RELAIS_PILOT_DRIVER_DOCS==="1"),"Interrupteur distinct de la présence du coffre. Aucun dossier réel testé."),
 stateRow("vehicle_docs_upload","Autorisation de dépôt véhicule",status(hasStorage&&env.RELAIS_PILOT_VEHICLE_DOCS==="1"),"Interrupteur distinct de la présence du coffre. Aucune activation automatique."),
 stateRow("routes","Google Maps / Routes",status(google),"La présence d’une clé ne confirme ni quota ni réponse ; le calcul de secours est distinct."),
 stateRow("flight","Horaires de vols",status(flight),"Aucune requête au fournisseur ni statut de vol confirmé."),
 stateRow("rail","Horaires des trains",status(rail),"Aucune requête SNCF ni disponibilité en temps réel confirmée."),
 stateRow("ai","Lecture IA Mistral",status(ai),"Aucun appel à l’IA, crédit ou facturation déclenchés."),
 stateRow("native_gps","Position GPS Android",status(env.RELAIS_MOBILE_PILOT_NATIVE_GPS==="1"),"Aucun GPS réel ni sonnerie vérifiés. Essai sur téléphone avec accord des testeurs."),
 stateRow("stripe","Stripe en mode test",status(isPilotCheckoutEnabled(env)),"Aucune transaction effectuée. Aucun paiement réel.")
 ];
};
/** Diagnostic borné au pilote isolé. Ni appel réseau fournisseur, ni donnée nominative, ni valeur de réglage retournée. */
export async function getAdminLaunchReadiness(adminId:string,env:Env=process.env):Promise<LaunchReadiness>{
 const unknownSchema=()=>keys.map(key=>stateRow(key,schemaLabels[key],"unknown","Lecture du schéma non confirmée."));
 const unverified=(state:LaunchState,detail:string):LaunchReadiness=>({isolation:stateRow("isolation","Isolation du pilote",state,detail),schema:unknownSchema(),settings:settings(env,false)});
 if(!qaPilotEnvironment(env))return unverified("blocked","Le contexte de Preview et de base isolée ne correspond pas au pilote attendu. Aucun diagnostic SQL lancé.");
 let rows:unknown;
 try{
  [rows]=await withUser(adminId,sql=>[sql`SELECT
   app.is_admin() AS authorized,
   current_database()='relais_pilote' AS isolated,
   pg_catalog.to_regprocedure('app.public_booking_account_once(uuid,text,jsonb,uuid)') IS NOT NULL AND pg_catalog.to_regprocedure('app.public_booking_account_replay(uuid,text,uuid)') IS NOT NULL AS account,
   pg_catalog.to_regclass('app.round_trips') IS NOT NULL AND pg_catalog.to_regprocedure('app.public_round_trip_once(uuid,text,jsonb,jsonb,uuid)') IS NOT NULL AS "roundTrips",
   pg_catalog.to_regclass('app.booking_series') IS NOT NULL AND pg_catalog.to_regprocedure('app.public_booking_series(uuid,uuid,text,text,jsonb)') IS NOT NULL AS series,
   pg_catalog.to_regclass('app.business_bookings') IS NOT NULL AND pg_catalog.to_regprocedure('app.admin_business_ops_queue_page(text,text,integer)') IS NOT NULL AS business,
   pg_catalog.to_regclass('app.admin_network_contacts') IS NOT NULL
    AND pg_catalog.to_regprocedure('app.admin_prepare_network_driver_invite(uuid)') IS NOT NULL
    AND pg_catalog.to_regprocedure('app.admin_activate_network_assistance(uuid,uuid,integer,integer,text)') IS NOT NULL
    AND pg_catalog.to_regprocedure('app.admin_create_network_referrer(uuid,uuid,uuid,text,integer)') IS NOT NULL
    AND pg_catalog.to_regprocedure('app.admin_set_network_operator(uuid,uuid,text,text)') IS NOT NULL
    AND pg_catalog.to_regprocedure('app.admin_set_network_driver(uuid,uuid,uuid)') IS NOT NULL
    AND pg_catalog.to_regprocedure('app.admin_set_network_business(uuid,uuid,uuid)') IS NOT NULL
    AND EXISTS(SELECT 1 FROM pg_catalog.pg_attribute WHERE attrelid=pg_catalog.to_regclass('app.admin_network_contacts') AND attname='network_link_state' AND NOT attisdropped) AS network,
   (SELECT count(*) FROM pg_catalog.pg_enum e JOIN pg_catalog.pg_type t ON t.oid=e.enumtypid JOIN pg_catalog.pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='app' AND t.typname='ride_platform' AND e.enumlabel IN ('city_airport_taxis','airports_taxi_transfers'))=2 AS catalog,
   pg_catalog.to_regclass('app.driver_documents') IS NOT NULL
    AND pg_catalog.to_regprocedure('app.admin_review_driver_document(uuid,uuid,text,boolean,text)') IS NOT NULL AS "driverDocuments",
   pg_catalog.to_regclass('app.vehicle_documents') IS NOT NULL
    AND pg_catalog.to_regprocedure('app.confirm_vehicle_registration_date(uuid,uuid,uuid,uuid,date,text,text,text)') IS NOT NULL
    AND pg_catalog.to_regprocedure('app.vehicle_document_compliance_v2(uuid)') IS NOT NULL
    AND EXISTS(SELECT 1 FROM pg_catalog.pg_attribute WHERE attrelid=pg_catalog.to_regclass('app.vehicle_documents') AND attname='first_registered_on' AND NOT attisdropped) AS "vehicleDocuments",
   pg_catalog.to_regclass('app.driver_gps_presence') IS NOT NULL AND pg_catalog.to_regclass('app.gps_test_offers') IS NOT NULL AND pg_catalog.to_regprocedure('app.push_subscribe_app(text)') IS NOT NULL AS gps,
   pg_catalog.to_regclass('app.pilot_checkout_attempts') IS NOT NULL AND pg_catalog.to_regprocedure('app.passenger_prepare_pilot_checkout(text,text,integer,text)') IS NOT NULL AS payment`]);
 }catch{return unverified("unknown","La base n’a pas répondu. Aucune présence ni absence de module confirmée.");}
 const raw=Array.isArray(rows)&&rows.length===1?rows[0] as Record<string,unknown>:null;
 if(!raw||raw.authorized!==true)return unverified("unknown","Autorisation ou réponse SQL non confirmée.");
 if(raw.isolated!==true)return unverified("blocked","L’identité de la base isolée n’a pas été confirmée.");
 const schema=keys.map(key=>stateRow(key,schemaLabels[key],typeof raw[key]!=="boolean"?"unknown":raw[key]?"present":"missing",
 "Présence des objets seulement ; révision et parcours métier non confirmés par ce contrôle."));
 return {isolation:stateRow("isolation","Isolation du pilote","present","Contexte Preview et nom de la base isolée confirmés."),schema,settings:settings(env,true)};
}
