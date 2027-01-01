// Recette concurrente sur PostgreSQL jetable : deux UUID distincts pour le même compte et le même départ.
import assert from "node:assert/strict";
import {setTimeout as wait} from "node:timers/promises";
export function rejectedConcurrentSeries(result){
 if(result.status!==3||result.signal||result.error)return false;
 const errors=String(result.stderr??"").split(/\r?\n/).filter(line=>/\b(?:ERROR|FATAL|PANIC):/.test(line));
 return errors.length===1&&/^(?:psql:.*:\d+:\s*)?ERROR:\s+P4129:\s+Série en chevauchement\s*$/.test(errors[0]);
}
const driver="a2890000-0000-4000-8000-000000000001",passenger="a2890000-0000-4000-8000-000000000002",oneId="a2890000-0000-4000-8000-000000000003",twoId="a2890000-0000-4000-8000-000000000004";
const sqlString=s=>"'"+s.replaceAll("'","''")+"'";
function session(name,call){return "SET application_name='"+name+"';\nSET statement_timeout='20s';\nSET idle_in_transaction_session_timeout='25s';\nBEGIN;\n"+call+"\n";}
export async function exerciseConcurrentSeries({query,openPsql}){
 query("BEGIN; INSERT INTO app.profiles(id,display_name,email,role) VALUES('"+driver+"','Chauffeur fictif série','serie129@example.test','driver');"+
  "INSERT INTO app.drivers(id,slug,company_name,city,status) VALUES('"+driver+"','test-series-overlap','Transport fictif','Nantes','verified'); COMMIT;","Chauffeur fictif série");
 const [originalAt,newAt]=query("SELECT (date_trunc('hour',now())+interval '4 days')::text,(date_trunc('hour',now())+interval '11 days')::text;","Dates fixes de série").split("|");
 assert.ok(originalAt&&newAt);
 const base={slug:"test-series-overlap",clientName:"Passager fictif série",phone:"+33600000289",email:"passager289@example.test",pickupLabel:"Gare fictive",pickupLon:-1.54,pickupLat:47.21,dropoffLabel:"Aéroport fictif",dropoffLon:-1.60,dropoffLat:47.15,pickupAt:originalAt,passengers:2,luggage:1,totalCents:5000,distanceM:16000,durationS:1800,instantOk:false};
 const [originalId,reference]=query("SELECT * FROM app.public_booking_request("+sqlString(JSON.stringify(base))+"::jsonb);","Course source fictive").split("|");
 assert.match(reference,/^RV-\d{4}-\d{6}$/);
 query("BEGIN; INSERT INTO app.passenger_booking_accounts(booking_id,passenger_user_id) VALUES('"+originalId+"','"+passenger+"');SET LOCAL ROLE app_user;SELECT set_config('app.user_id','"+driver+"',true);SELECT reference FROM app.set_booking_status('"+originalId+"','confirmed');COMMIT;","Source confirmée liée au passager");
 const rides=[{...base,pickupAt:newAt}];
 const call=id=>"SELECT * FROM app.public_booking_series('"+id+"','"+passenger+"',repeat('a',64),'"+reference+"',"+sqlString(JSON.stringify(rides))+"::jsonb);";
 const a=openPsql(),b=openPsql();
 try{
  a.write(session("relais_qa_series_first",call(oneId)));
  let ready=false;
  for(let n=0;n<100;n++){
   if(query("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='relais_qa_series_first' AND state='idle in transaction' AND query LIKE '%app.public_booking_series%');","Première série non commise")==="t"){ready=true;break;}
   if(a.closed())break;
   await wait(50);
  }
  assert.ok(ready,"La première série n’a pas acquis le verrou");
  b.end(session("relais_qa_series_second",call(twoId))+"COMMIT;\n");
  let blocked=false;
  for(let n=0;n<60;n++){
   if(query("SELECT EXISTS(SELECT 1 FROM pg_stat_activity replay JOIN pg_stat_activity original ON original.pid=ANY(pg_blocking_pids(replay.pid)) WHERE replay.application_name='relais_qa_series_second' AND original.application_name='relais_qa_series_first' AND replay.wait_event_type='Lock');","Blocage du second UUID")==="t"){blocked=true;break;}
   if(b.closed())break;
   await wait(50);
  }
  assert.ok(blocked,"Le deuxième UUID n’a pas attendu la première transaction");
  a.end("COMMIT;\n");const [first,second]=await Promise.all([a.result,b.result]);
  assert.equal(first.status,0,"Première série rejetée");assert.match(String(first.stdout).trim(),/^RV-\d{4}-\d{6}\|f$/);
  assert.ok(rejectedConcurrentSeries(second),"Le deuxième UUID n’a pas reçu le refus P4129");
  const actual=query("WITH rides AS (SELECT s.booking_id FROM app.booking_series s JOIN app.bookings b ON b.id=s.booking_id WHERE b.owner_driver_id='"+driver+"') SELECT (SELECT count(*) FROM rides),"+
   "(SELECT count(*) FROM app.passenger_booking_accounts a JOIN rides r ON r.booking_id=a.booking_id WHERE a.passenger_user_id='"+passenger+"'),"+
   "(SELECT count(*) FROM app.price_versions p JOIN rides r ON r.booking_id=p.booking_id),"+
   "(SELECT count(*) FROM app.notifications n JOIN rides r ON n.link='/espace/courses/'||r.booking_id WHERE n.kind='booking_request'),"+
   "(SELECT count(*) FROM app.email_queue e JOIN rides r ON r.booking_id=e.booking_id WHERE e.kind IN ('client_series','driver_series') AND e.sent_at IS NULL),"+
   "(SELECT count(*) FROM app.ledger_transactions l JOIN rides r ON r.booking_id=l.booking_id);","Une seule série, prix et alertes non envoyées");
   assert.equal(actual,"1|1|1|1|2|0","Pas de double dossier, prix, alerte ou paiement");
   console.log("Séries simultanées : verrou observé entre deux UUID, un seul dossier, seconde série refusée P4129.");
 }finally{a.stop();b.stop();await Promise.all([a.result,b.result]);}
}
