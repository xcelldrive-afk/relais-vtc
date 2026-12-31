// Recette d'un double clic sur un aller-retour, avec deux transactions serveur.
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

function receipt(result){
 if(result.status!==0||result.signal||result.error||/\b(?:ERROR|FATAL|PANIC):/.test(String(result.stderr??"")))return null;
 const row=String(result.stdout??"").trim();
 const m=/^(RV-\d{4}-\d{6})\|([A-Za-z0-9_-]{24})\|([A-Za-z0-9_-]{24})$/.exec(row);
 return m&&m[2]!==m[3]?row:null;
}
export function sameRoundTripReceipt(a,b){
 const one=receipt(a);
 return one!==null&&one===receipt(b);
}

const driver="a2650000-0000-4000-8000-000000000001";
const passenger="a2650000-0000-4000-8000-000000000002";
const other="a2650000-0000-4000-8000-000000000003";
const request="a2650000-0000-4000-8000-000000000004";
const sqlString=s=>"'"+s.replaceAll("'","''")+"'";
function session(name,call){
 return "SET application_name='"+name+"';\nSET statement_timeout='20s';\nSET idle_in_transaction_session_timeout='25s';\nBEGIN;\n"+call+"\n";
}

export async function exerciseConcurrentRoundTrip({query,openPsql}){
 query("BEGIN; INSERT INTO app.profiles(id,display_name,email,role) VALUES('"+driver+"','Chauffeur fictif aller-retour','chauffeur@example.test','driver');"+
  "INSERT INTO app.drivers(id,slug,company_name,city,status) VALUES('"+driver+"','test-round-trip','Transport fictif','Nantes','verified'); COMMIT;","Préparer chauffeur fictif aller-retour");
 const [outAt,backAt]=query("SELECT (date_trunc('hour',now())+interval '4 days')::text,(date_trunc('hour',now())+interval '5 days')::text;","Dates fixes de recette").split("|");
 assert.ok(outAt&&backAt,"Dates de la recette manquantes");
 const out={slug:"test-round-trip",clientName:"Passager fictif",phone:"+33600000265",email:"passager@example.test",
  pickupAt:outAt,pickupLabel:"Gare fictive",pickupLon:-1.54,pickupLat:47.21,dropoffLabel:"Aéroport fictif",dropoffLon:-1.60,dropoffLat:47.15,
  passengers:2,luggage:1,totalCents:5000,distanceM:16000,durationS:1800,instantOk:false};
 const back={...out,pickupAt:backAt,pickupLabel:out.dropoffLabel,pickupLon:out.dropoffLon,pickupLat:out.dropoffLat,
  dropoffLabel:out.pickupLabel,dropoffLon:out.pickupLon,dropoffLat:out.pickupLat,totalCents:6000};
 const call=(fingerprint,identity=passenger,returnRide=back)=>"SELECT * FROM app.public_round_trip_once('"+request+"',repeat('"+fingerprint+"',64),"+
  sqlString(JSON.stringify(out))+"::jsonb,"+sqlString(JSON.stringify(returnRide))+"::jsonb,'"+identity+"');";
 const a=openPsql(), b=openPsql();
 try{
  a.write(session("relais_qa_round_first",call("a")));
  let ready=false;
  for(let n=0;n<100;n++){
   if(query("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='relais_qa_round_first' AND state='idle in transaction' AND query LIKE '%app.public_round_trip_once%');","Première réservation non commise")==="t"){ready=true;break;}
   if(a.closed())break;
   await wait(50);
  }
  assert.ok(ready,"La première réservation aller-retour n’a pas acquis le verrou");
  b.end(session("relais_qa_round_second",call("a"))+"COMMIT;\n");
  let blocked=false;
  for(let n=0;n<60;n++){
   if(query("SELECT EXISTS(SELECT 1 FROM pg_stat_activity replay JOIN pg_stat_activity original ON original.pid=ANY(pg_blocking_pids(replay.pid)) WHERE replay.application_name='relais_qa_round_second' AND original.application_name='relais_qa_round_first' AND replay.wait_event_type='Lock');","Blocage du double envoi")==="t"){blocked=true;break;}
   if(b.closed())break;
   await wait(50);
  }
  assert.ok(blocked,"Le second envoi n’a pas attendu la première transaction");
  a.end("COMMIT;\n");
  const [one,two]=await Promise.all([a.result,b.result]);
  assert.ok(sameRoundTripReceipt(one,two),"Les deux envois n’ont pas rendu une seule et même paire de reçus");
  // Une empreinte nouvelle correspond à un changement de trajet (calculée par le serveur).
  // Le même identifiant de tentative ne doit pas non plus permettre à un autre compte de lire le reçu.
  for(const sql of [call("b",passenger,{...back,totalCents:6100}),call("a",other)]){
   query("DO $test$ BEGIN BEGIN "+sql.replace(/^SELECT \* FROM /,"PERFORM ")+" RAISE EXCEPTION 'Conflit non rejeté'; EXCEPTION WHEN SQLSTATE 'P4090' THEN NULL; END; END $test$;","Rejet du conflit de tentative");
  }
  const state=query("WITH rides AS (SELECT id,reference,tracking_token FROM app.bookings WHERE owner_driver_id='"+driver+"'),"+
   "prices AS (SELECT p.total_cents FROM app.price_versions p JOIN rides r ON r.id=p.booking_id) "+
   "SELECT (SELECT count(*) FROM rides),"+
   "(SELECT count(*) FROM app.public_booking_attempts a JOIN rides r ON r.id=a.booking_id WHERE a.request_id IN ('"+request+"',app.return_request_id('"+request+"'))),"+
   "(SELECT count(*) FROM app.passenger_booking_accounts m JOIN rides r ON r.id=m.booking_id WHERE m.passenger_user_id='"+passenger+"'),"+
   "(SELECT count(*) FROM app.round_trips rt JOIN rides o ON o.tracking_token=rt.outbound_token JOIN rides b ON b.tracking_token=rt.return_token),"+
   "(SELECT count(*) FROM prices),(SELECT sum(total_cents) FROM prices),"+
   "(SELECT count(*) FROM app.audit_logs a JOIN rides r ON r.id=a.entity_id WHERE a.action='booking.requested'),"+
   "(SELECT count(*) FROM app.notifications n WHERE n.recipient_id='"+driver+"' AND n.kind='booking_request'),"+
   "(SELECT count(*) FROM app.email_queue q JOIN rides r ON r.id=q.booking_id WHERE q.kind IN ('driver_request','client_received') AND q.sent_at IS NULL),"+
   "(SELECT count(*) FROM app.email_queue q JOIN rides r ON r.id=q.booking_id WHERE q.sent_at IS NOT NULL),"+
   "(SELECT count(*) FROM app.ledger_transactions l JOIN rides r ON r.id=l.booking_id);","Deux courses, historique, reçus, prix et alertes");
  assert.equal(state,"2|2|2|1|2|11000|2|2|4|0|0","Pas de course, reçu, tarif, alerte ou transaction en double");
  // Vérifier que les deux jetons de suivi pointent réellement sur la paire en base.
  const [reference,outToken,backToken]=receipt(one).split("|");
  const actual=query("SELECT a.reference,(SELECT token FROM app.public_other_leg(a.tracking_token)),(SELECT token FROM app.public_other_leg(b.tracking_token)) FROM app.round_trips rt JOIN app.bookings a ON a.tracking_token=rt.outbound_token JOIN app.bookings b ON b.tracking_token=rt.return_token WHERE a.owner_driver_id='"+driver+"';","Liens de suivi réciproques");
  assert.equal(actual,[reference,backToken,outToken].join("|"),"Les deux liens de suivi doivent être réciproques");
  console.log("Aller-retour simultané : verrou observé, deux trajets et mêmes reçus, conflits refusés, alertes uniques non envoyées.");
 }finally{
  a.stop();b.stop();await Promise.all([a.result,b.result]);
 }
}
