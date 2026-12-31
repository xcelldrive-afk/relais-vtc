// Deux véritables sessions serveur : deux clients distincts, même chauffeur et même créneau.
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

function receipt(result){
 if(result.status!==0||result.signal||result.error||/\b(?:ERROR|FATAL|PANIC):/.test(String(result.stderr??"")))return null;
 return /^(RV-\d{4}-\d{6})\|([A-Za-z0-9_-]{24})$/.exec(String(result.stdout??"").trim());
}
export function distinctInstantReceipts(a,b){
 const one=receipt(a),two=receipt(b);
 return !!one&&!!two&&one[1]!==two[1]&&one[2]!==two[2];
}
const driver="a2660000-0000-4000-8000-000000000001";
const passengers=["a2660000-0000-4000-8000-000000000002","a2660000-0000-4000-8000-000000000003"];
const requests=["a2660000-0000-4000-8000-000000000004","a2660000-0000-4000-8000-000000000005"];
const sqlString=s=>"'"+s.replaceAll("'","''")+"'";
function session(name,call){
 return "SET application_name='"+name+"';\nSET statement_timeout='20s';\nSET idle_in_transaction_session_timeout='25s';\nBEGIN;\n"+call+"\n";
}
export async function exerciseConcurrentInstant({query,openPsql}){
 query("BEGIN; INSERT INTO app.profiles(id,display_name,email,role) VALUES('"+driver+"','Chauffeur fictif simultané','instant@example.test','driver');"+
 "INSERT INTO app.drivers(id,slug,company_name,city,status,instant_lead_h) VALUES('"+driver+"','test-instant-slot','Transport fictif','Nantes','verified',3);"+
 "INSERT INTO app.vehicles(driver_id,make,model,seats,is_active) VALUES('"+driver+"','Marque fictive','Modèle fictif',4,true); COMMIT;","Préparer chauffeur disponible fictif");
 const at=query("SELECT (date_trunc('hour',now())+interval '4 days')::text;","Créneau de recette");
 assert.ok(at,"Créneau manquant");
 assert.equal(query("SELECT count(*) FROM app.public_instant(ARRAY['test-instant-slot'],'"+at+"',1800,-1.54,47.21,-1.60,47.15,2,1);","Vérifier disponibilité avant concurrence"),"1");
 const ride={slug:"test-instant-slot",pickupAt:at,pickupLabel:"Gare fictive",pickupLon:-1.54,pickupLat:47.21,dropoffLabel:"Aéroport fictif",dropoffLon:-1.60,dropoffLat:47.15,passengers:2,luggage:1,totalCents:5000,distanceM:16000,durationS:1800,instantOk:true};
 const call=i=>"SELECT reference,tracking_token FROM app.public_booking_account_once('"+requests[i]+"',repeat('"+(i?"b":"a")+"',64),"+sqlString(JSON.stringify({...ride,clientName:"Passager fictif "+i,phone:"+3360000026"+i,email:"instant"+i+"@example.test"}))+"::jsonb,'"+passengers[i]+"');";
 const a=openPsql(),b=openPsql();
 try{
  a.write(session("relais_qa_instant_first",call(0)));
  let ready=false;
  for(let n=0;n<100;n++){
   if(query("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='relais_qa_instant_first' AND state='idle in transaction' AND query LIKE '%app.public_booking_account_once%');","Première confirmation non commise")==="t"){ready=true;break;}
   if(a.closed())break;
   await wait(50);
  }
  assert.ok(ready,"La première demande n'a pas terminé sous verrou");
  b.end(session("relais_qa_instant_second",call(1))+"COMMIT;\n");
  let blocked=false;
  for(let n=0;n<60;n++){
   if(query("SELECT EXISTS(SELECT 1 FROM pg_stat_activity replay JOIN pg_stat_activity original ON original.pid=ANY(pg_blocking_pids(replay.pid)) WHERE replay.application_name='relais_qa_instant_second' AND original.application_name='relais_qa_instant_first' AND replay.wait_event_type='Lock');","Deuxième passager attend le verrou")==="t"){blocked=true;break;}
   if(b.closed())break;
   await wait(50);
  }
  assert.ok(blocked,"Le second passager n'a pas attendu la première transaction");
  a.end("COMMIT;\n");
  const [one,two]=await Promise.all([a.result,b.result]);
  assert.ok(distinctInstantReceipts(one,two),"Deux demandes distinctes doivent obtenir deux reçus distincts");
  for(const [i,result] of [one,two].entries()){
   const [,reference,token]=receipt(result);
   const state=query("SELECT b.reference,b.tracking_token,b.status::text,(b.instant_at IS NOT NULL),a.passenger_user_id FROM app.public_booking_attempts t JOIN app.bookings b ON b.id=t.booking_id JOIN app.passenger_booking_accounts a ON a.booking_id=b.id WHERE t.request_id='"+requests[i]+"' AND b.owner_driver_id='"+driver+"';","Identité et confirmation de la demande");
   assert.equal(state,[reference,token,i===0?"confirmed":"draft",i===0?"t":"f",passengers[i]].join("|"),"Seul le premier passager doit recevoir une confirmation immédiate");
  }
  const state=query("WITH rides AS (SELECT id,status FROM app.bookings WHERE owner_driver_id='"+driver+"') "+
   "SELECT (SELECT count(*) FROM rides),(SELECT count(*) FROM rides WHERE status='confirmed'),(SELECT count(*) FROM rides WHERE status='draft'),"+
   "(SELECT count(*) FROM app.price_versions p JOIN rides r ON r.id=p.booking_id),"+
   "(SELECT count(*) FROM app.notifications n WHERE n.recipient_id='"+driver+"' AND n.kind='booking_request' AND n.title='Nouvelle course confirmée'),"+
   "(SELECT count(*) FROM app.notifications n WHERE n.recipient_id='"+driver+"' AND n.kind='booking_request' AND n.title='Nouvelle demande de réservation'),"+
   "(SELECT count(*) FROM app.email_queue q JOIN rides r ON r.id=q.booking_id WHERE r.status='confirmed' AND q.kind IN ('client_confirmed','driver_confirmed') AND q.sent_at IS NULL),"+
   "(SELECT count(*) FROM app.email_queue q JOIN rides r ON r.id=q.booking_id WHERE r.status='draft' AND q.kind IN ('client_received','driver_request') AND q.sent_at IS NULL),"+
   "(SELECT count(*) FROM app.email_queue q JOIN rides r ON r.id=q.booking_id WHERE q.sent_at IS NOT NULL),"+
   "(SELECT count(*) FROM app.ledger_transactions l JOIN rides r ON r.id=l.booking_id);","Deux demandes, une confirmation et files locales");
  assert.equal(state,"2|1|1|2|1|1|2|2|0|0","Pas de double confirmation ni de message ou mouvement financier erroné");
  console.log("Créneau simultané : verrou observé, un chauffeur, deux passagers distincts, une confirmation et une demande en attente, aucun envoi.");
 }finally{
  a.stop();b.stop();await Promise.all([a.result,b.result]);
 }
}
