-- Test : course réglée en ligne, puis attente facturée ; le registre concorde et l'attente reste à encaisser.
-- Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
 owner_id uuid:='22222222-2222-4222-8222-222222222222'; driver_id uuid:='33333333-3333-4333-8333-333333333333'; admin uuid:='77777777-7777-4777-8777-777777777777'; p uuid:='99999999-9999-4999-8999-999999999999';
 bid uuid:=gen_random_uuid(); pv uuid:=gen_random_uuid(); client uuid:=gen_random_uuid(); sid uuid; ref text:='RV-2710-100090'; attempt uuid; split jsonb; n int;
BEGIN
 INSERT INTO app.profiles(id,display_name,role) VALUES(owner_id,'Référent fictif','driver'),(driver_id,'Chauffeur fictif','driver'),(admin,'Admin fictif','admin');
 INSERT INTO app.drivers(id,slug,company_name,status) VALUES(owner_id,'test-owner','Référent test','verified'),(driver_id,'test-driver','Chauffeur test','verified');
 INSERT INTO app.clients(id,owner_driver_id,full_name,email) VALUES(client,owner_id,'CLIENT SECRET','secret@example.test');
 INSERT INTO app.bookings(id,owner_driver_id,client_id,reference,source,pickup_at,pickup_address,dropoff_address,pickup_point,channel,passengers,luggage)
 VALUES(bid,owner_id,client,ref,'own',now()+interval '2 days','Gare fictive','Aéroport fictif',public.ST_SetSRID(public.ST_MakePoint(-1.5418,47.2173),4326)::public.geography,'page',2,1);
 INSERT INTO app.price_versions(id,booking_id,total_cents,distance_m,duration_s,created_by) VALUES(pv,bid,7000,10000,1800,owner_id);
 UPDATE app.bookings SET price_version_id=pv,status='confirmed' WHERE id=bid;
 INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,accepted_by,status,commission_bp) VALUES(bid,owner_id,driver_id,driver_id,'accepted',1500) RETURNING id INTO sid;
 UPDATE app.bookings SET assigned_driver_id=driver_id,status='accepted' WHERE id=bid;
 INSERT INTO app.passenger_booking_accounts(booking_id,passenger_user_id) VALUES(bid,p);
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',p::text,true);
 attempt:=(app.passenger_prepare_pilot_checkout(ref,app.passenger_pilot_checkout(ref)->>'snapshot',7000,'https://relais-test.vercel.app')->>'id')::uuid;
 RESET ROLE;
 ASSERT app.bind_pilot_checkout(attempt,'cs_test_waiting') AND app.confirm_pilot_checkout(attempt,'cs_test_waiting',7000,'paid')='paid';
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',driver_id::text,true);
 PERFORM app.set_booking_status(bid,'en_route'); PERFORM app.set_booking_status(bid,'arrived'); PERFORM app.set_booking_status(bid,'on_board');
 RESET ROLE;
 -- 40 min d'attente après le rendez-vous : 20 €
 UPDATE app.booking_status_events SET at=(SELECT pickup_at FROM app.bookings WHERE id=bid)-interval '5 minutes' WHERE booking_id=bid AND to_status='arrived';
 UPDATE app.booking_status_events SET at=(SELECT pickup_at FROM app.bookings WHERE id=bid)+interval '40 minutes' WHERE booking_id=bid AND to_status='on_board';
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',driver_id::text,true);
 ASSERT app.bill_waiting(bid,true)=2000;
 PERFORM set_config('app.user_id',admin::text,true);
 split:=app.admin_commission_preview(ref);
 ASSERT split->>'state'='estimated' AND split->>'total_cents'='7000' AND split->>'waiting_cents'='0', format('Avant clôture : %s',split);
 PERFORM set_config('app.user_id',driver_id::text,true); PERFORM app.set_booking_status(bid,'completed');
 PERFORM set_config('app.user_id',admin::text,true);
 split:=app.admin_commission_preview(ref);
 ASSERT split->>'state'='recorded' AND split->>'total_cents'='9000' AND split->>'waiting_cents'='2000' AND split->>'driver_cents'='7072' AND split->>'sharer_cents'='1326', format('Course payée avec attente : %s',split);
 RESET ROLE;
 -- Le règlement en ligne reste celui du prix : l'attente n'est pas marquée payée
 SELECT count(*) INTO n FROM app.pilot_checkout_attempts WHERE booking_id=bid AND state='paid' AND amount_cents=7000; ASSERT n=1;
 ASSERT app.pilot_required_payment_state((SELECT b FROM app.bookings b WHERE id=bid))='paid';
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
