DO $test$
DECLARE
 owner_id uuid:='22222222-2222-4222-8222-222222222222'; driver_id uuid:='33333333-3333-4333-8333-333333333333'; admin uuid:='77777777-7777-4777-8777-777777777777'; p uuid:='99999999-9999-4999-8999-999999999999';
 bid2 uuid:=gen_random_uuid(); pv2 uuid:=gen_random_uuid(); bid uuid:=gen_random_uuid(); pv uuid:=gen_random_uuid(); client uuid:=gen_random_uuid(); sid uuid; ref text:='RV-2710-100001'; attempt uuid; split jsonb; blocked boolean;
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
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',admin::text,true);
 ASSERT app.admin_commission_preview(ref)->>'state'='unverified';
 PERFORM set_config('app.user_id',driver_id::text,true);
 blocked:=false; BEGIN PERFORM app.admin_commission_preview(ref); EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END; ASSERT blocked;
 PERFORM set_config('app.user_id',p::text,true);
 attempt:=(app.passenger_prepare_pilot_checkout(ref,app.passenger_pilot_checkout(ref)->>'snapshot',7000,'https://relais-test.vercel.app')->>'id')::uuid;
 RESET ROLE;
 ASSERT app.bind_pilot_checkout(attempt,'cs_test_split');
 ASSERT app.confirm_pilot_checkout(attempt,'cs_test_split',7000,'paid')='paid';
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',admin::text,true);
 split:=app.admin_commission_preview(ref);
 ASSERT split->>'state'='estimated' AND split->>'sharer_cents'='1031' AND split->>'driver_cents'='5495' AND split->>'platform_cents'='344';
 ASSERT NOT (split::text ~ 'secret|cs_test_|driver_id|booking_id');
 RESET ROLE;
 ASSERT (SELECT count(*) FROM app.ledger_transactions WHERE booking_id=bid)=0;
 -- Le deuxième exemple teste zéro commission, sans changer les frais de plateforme.
 UPDATE app.shares SET commission_bp=0 WHERE id=sid;
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',admin::text,true);
 split:=app.admin_commission_preview(ref);
 ASSERT split->>'state'='estimated' AND split->>'sharer_cents'='0' AND split->>'platform_cents'='344' AND split->>'driver_cents'='6526';
 RESET ROLE;
 UPDATE app.bookings SET status='en_route' WHERE id=bid;
 UPDATE app.bookings SET status='arrived' WHERE id=bid;
 UPDATE app.bookings SET status='on_board' WHERE id=bid;
 UPDATE app.bookings SET status='completed' WHERE id=bid;
 -- Clôture de test existante; aucun nouvel écrit par la requête de lecture.
 PERFORM app.record_booking_settlement(bid,'settle:'||bid,true);
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',admin::text,true);
 split:=app.admin_commission_preview(ref);
 ASSERT split->>'state'='recorded' AND split->>'sharer_cents'='0';
 RESET ROLE;
 UPDATE app.shares SET commission_bp=1500 WHERE id=sid;
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',admin::text,true);
 ASSERT app.admin_commission_preview(ref)->>'state'='review';
 RESET ROLE;
 ASSERT (SELECT count(*) FROM app.ledger_transactions WHERE booking_id=bid)=1;
 -- Une course grand public partagée : l'offre et le registre ont des barèmes divergents.
 INSERT INTO app.bookings(id,owner_driver_id,client_id,reference,source,pickup_at,pickup_address,dropoff_address,pickup_point,channel,passengers,luggage)
 VALUES(bid2,owner_id,client,'RV-2710-100002','public',now()+interval '3 days','Gare fictive','Aéroport fictif',public.ST_SetSRID(public.ST_MakePoint(-1.5418,47.2173),4326)::public.geography,'page',2,1);
 INSERT INTO app.price_versions(id,booking_id,total_cents,distance_m,duration_s,created_by) VALUES(pv2,bid2,7000,10000,1800,owner_id);
 UPDATE app.bookings SET price_version_id=pv2,status='confirmed' WHERE id=bid2;
 INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,accepted_by,status,commission_bp) VALUES(bid2,owner_id,driver_id,driver_id,'accepted',1500);
 UPDATE app.bookings SET assigned_driver_id=driver_id,status='accepted' WHERE id=bid2;
 INSERT INTO app.passenger_booking_accounts(booking_id,passenger_user_id) VALUES(bid2,p);
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',p::text,true);
 attempt:=(app.passenger_prepare_pilot_checkout('RV-2710-100002',app.passenger_pilot_checkout('RV-2710-100002')->>'snapshot',7000,'https://relais-test.vercel.app')->>'id')::uuid;
 RESET ROLE;
 ASSERT app.bind_pilot_checkout(attempt,'cs_test_public_split');
 ASSERT app.confirm_pilot_checkout(attempt,'cs_test_public_split',7000,'paid')='paid';
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',admin::text,true);
 ASSERT app.admin_commission_preview('RV-2710-100002')=jsonb_build_object('state','review');
 RESET ROLE;
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
