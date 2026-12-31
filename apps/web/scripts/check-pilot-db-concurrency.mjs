// Exclusivité du partage : deux sessions distinctes sur la base de recette locale.
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

export function rejectedConcurrentAcceptance(result){
 const errors=String(result.stderr??"").split(/\r?\n/).filter(line=>/\b(?:ERROR|FATAL|PANIC):/.test(line));
 return result.status===3&&!result.signal&&!result.error&&errors.length===1&&
  /^(?:psql:.*:\d+:\s*)?ERROR:\s+P0001:\s+Offre indisponible\s*$/.test(errors[0]);
}

const owner="11111111-1111-1111-1111-111111111111";
const first="22222222-2222-2222-2222-222222222222";
const second="33333333-3333-3333-3333-333333333333";
const booking="44444444-4444-4444-4444-444444444444";
const offer="55555555-5555-5555-5555-555555555555";
const client="66666666-6666-6666-6666-666666666666";
const price="77777777-7777-7777-7777-777777777777";
const setup=[
 "BEGIN;",
 "INSERT INTO app.profiles(id,display_name,role) VALUES ('"+owner+"','Détenteur fictif','driver'),('"+first+"','Chauffeur fictif A','driver'),('"+second+"','Chauffeur fictif B','driver');",
 "INSERT INTO app.drivers(id,slug,company_name,city,status) VALUES ('"+owner+"','test-owner','Société test','Nantes','verified'),('"+first+"','test-first','Société A test','Nantes','verified'),('"+second+"','test-second','Société B test','Nantes','verified');",
 "SET LOCAL ROLE app_user;",
 "SELECT set_config('app.user_id','"+owner+"',true);",
 "INSERT INTO app.clients(id,owner_driver_id,full_name) VALUES('"+client+"','"+owner+"','Client fictif');",
 "INSERT INTO app.bookings(id,owner_driver_id,client_id,source,status,pickup_address,dropoff_address,pickup_at) VALUES('"+booking+"','"+owner+"','"+client+"','own','draft','Gare fictive','Aéroport fictif',now()+interval '2 days');",
 "INSERT INTO app.booking_passengers(booking_id,full_name,phone) VALUES('"+booking+"','Passager fictif','+33600000000');",
 "INSERT INTO app.price_versions(id,booking_id,total_cents) VALUES('"+price+"','"+booking+"',7000);",
 "UPDATE app.bookings SET price_version_id='"+price+"' WHERE id='"+booking+"';",
 "SELECT app.set_booking_status('"+booking+"','confirmed');",
 "INSERT INTO app.shares(id,booking_id,from_driver_id,to_driver_id,commission_bp,expires_at) VALUES('"+offer+"','"+booking+"','"+owner+"',NULL,1500,now()+interval '1 hour');",
 "COMMIT;"
].join("\n");
function acceptance(driver,name){
 return "SET application_name='"+name+"';\n"+
  "SET statement_timeout='20s';\nSET idle_in_transaction_session_timeout='25s';\nBEGIN;\nSET LOCAL ROLE app_user;\n"+
  "SELECT set_config('app.user_id','"+driver+"',true);\n"+
  "SELECT (app.accept_share('"+offer+"')).accepted_by;\n";
}

// Les fixtures sont commises intentionnellement dans le conteneur jetable : deux
// transactions indépendantes ne peuvent pas observer des fixtures non commises.
// Cette fonction est appelée après toutes les vérifications de rollback.
export async function exerciseConcurrentAcceptance({query,openPsql}){
 query(setup,"Préparer deux chauffeurs fictifs");
 assert.equal(query("SELECT count(*) FROM app.shares WHERE id='"+offer+"' AND status='offered';","Offre ouverte"),"1");
 const a=openPsql(), b=openPsql();
 try{
  a.write(acceptance(first,"relais_qa_accept_first"));
  // Démarrer B après réussite d'A, encore non validée (verrou détenu).
  let ready=false;
  for(let n=0;n<100;n++){
   if(query("SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='relais_qa_accept_first' AND state='idle in transaction' AND query LIKE '%app.accept_share%');","Première transaction") === "t"){ready=true;break;}
   if(a.closed())break;
   await wait(50);
  }
  assert.ok(ready,"La première session n’a pas acquis l’offre");
  b.end(acceptance(second,"relais_qa_accept_second")+"COMMIT;\n");
  // Vérifier le véritable blocage entre deux PID PostgreSQL. Sans cette
  // preuve, un simple test séquentiel pourrait réussir à tort.
  let blocked=false;
  for(let n=0;n<60;n++){
   if(query("SELECT EXISTS(SELECT 1 FROM pg_stat_activity loser JOIN pg_stat_activity winner ON winner.pid=ANY(pg_blocking_pids(loser.pid)) WHERE loser.application_name='relais_qa_accept_second' AND winner.application_name='relais_qa_accept_first' AND loser.wait_event_type='Lock');","Concurrence SQL") === "t"){blocked=true;break;}
   if(b.closed())break;
   await wait(50);
  }
  assert.ok(blocked,"La seconde session n’a pas attendu le verrou de la première");
  a.end("COMMIT;\n");
  const [won,lost]=await Promise.all([a.result,b.result]);
  assert.equal(won.status,0,"La transaction gagnante n’a pas été validée : "+won.stderr);
  assert.ok(!won.error&&!won.signal&&won.stdout.split(/\r?\n/).includes(first),"Identité gagnante incorrecte");
  assert.ok(rejectedConcurrentAcceptance(lost),"Refus de la seconde session inattendu : "+lost.stderr);
  const state=query("SELECT (SELECT count(*) FROM app.bookings WHERE id='"+booking+"' AND assigned_driver_id='"+first+"' AND status='accepted'),"+
   "(SELECT count(*) FROM app.shares WHERE booking_id='"+booking+"' AND status='accepted' AND accepted_by='"+first+"'),"+
   "(SELECT count(*) FROM app.audit_logs WHERE entity_id='"+offer+"' AND action='share.accepted'),"+
   "(SELECT count(*) FROM app.notifications WHERE share_id='"+offer+"' AND kind='offer_accepted' AND recipient_id='"+owner+"'),"+
   "(SELECT count(*) FROM app.ledger_transactions WHERE booking_id='"+booking+"');","Attribution et effets de l’acceptation");
  assert.equal(state,"1|1|1|1|0","Une course, un gagnant, un audit, une alerte interne, aucun mouvement financier");
  for(const [driver,expected] of [[first,"1"],[second,"0"]]){
   const rows=query("BEGIN; SET LOCAL ROLE app_user; SELECT set_config('app.user_id','"+driver+"',true); SELECT count(*) FROM app.booking_passenger('"+booking+"'); ROLLBACK;","Confidentialité après concurrence");
   assert.equal(rows.split(/\r?\n/).at(-1),expected,"Le passager doit rester inaccessible au perdant");
  }
  console.log("Acceptations simultanées : verrou PostgreSQL observé, un seul chauffeur, une seule alerte interne, aucun mouvement financier.");
 }finally{
  a.stop(); b.stop();
  await Promise.all([a.result,b.result]);
 }
}
