DO $test$
DECLARE
 admin_id uuid:='11111111-1111-4111-8111-111111111111'; a uuid:='22222222-2222-4222-8222-222222222222'; b uuid:='33333333-3333-4333-8333-333333333333'; c uuid:='44444444-4444-4444-8444-444444444444'; d uuid:='55555555-5555-4555-8555-555555555555';
 p uuid:='99999999-9999-4999-8999-999999999999'; q uuid:='88888888-8888-4888-8888-888888888888'; bid uuid:=gen_random_uuid(); pv uuid:=gen_random_uuid(); client uuid:=gen_random_uuid(); at_time timestamptz:=now()+interval '2 days'; ref text:='RV-2710-100001';
 r uuid; bi uuid; ci uuid; di uuid; data jsonb; blocked boolean;
BEGIN
 INSERT INTO app.profiles(id,display_name,role) VALUES(admin_id,'Admin','admin'),(a,'AA','driver'),(b,'BB','driver'),(c,'CC','driver'),(d,'DD','driver');
 INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'bid-a','AA','verified'),(b,'bid-b','BB','verified'),(c,'bid-c','CC','verified'),(d,'bid-d','DD','verified');
 INSERT INTO app.clients(id,owner_driver_id,full_name,email,phone) VALUES(client,a,'CLIENT SECRET','secret@example.test','+33600000001');
 INSERT INTO app.bookings(id,owner_driver_id,client_id,reference,source,pickup_at,pickup_address,dropoff_address,pickup_point,channel,passengers,luggage)
 VALUES(bid,a,client,ref,'public',at_time,'Gare fictive','Aéroport fictif',public.ST_SetSRID(public.ST_MakePoint(-1.5418,47.2173),4326)::public.geography,'page',2,1);
 INSERT INTO app.booking_passengers(booking_id,full_name,phone) VALUES(bid,'PASSAGER SECRET','+33600000002');
 INSERT INTO app.price_versions(id,booking_id,total_cents,distance_m,duration_s,created_by) VALUES(pv,bid,7000,10000,1800,a);
 UPDATE app.bookings SET price_version_id=pv,status='confirmed' WHERE id=bid;
 INSERT INTO app.booking_network_preferences(booking_id) VALUES(bid);
 INSERT INTO app.passenger_booking_accounts(booking_id,passenger_user_id) VALUES(bid,p);
 INSERT INTO app.vehicles(driver_id,make,model,category,seats,is_active,luggage_capacity) SELECT v,'Test','Berline','berline',4,true,2 FROM unnest(ARRAY[b,c,d]) v;
 INSERT INTO app.driver_documents(driver_id,kind,storage_key,mime,status,expires_on)
 SELECT v,doc,'documents-chauffeur/'||v||'/'||doc||'.pdf','application/pdf','approved',CASE WHEN doc IN ('permis','registre_vtc') THEN NULL ELSE at_time::date+30 END
 FROM unnest(ARRAY[b,c,d]) v CROSS JOIN unnest(ARRAY['carte_vtc','permis','registre_vtc','assurance_rc']::app.driver_doc_kind[]) doc;
 INSERT INTO app.driver_pickup_zones(driver_id,zones) VALUES(b,ARRAY['nantes']),(c,ARRAY['nantes']),(d,ARRAY['nantes']);
 INSERT INTO app.driver_dispatch_windows(driver_id,starts_at,ends_at) VALUES(b,at_time-interval '15 min',at_time+interval '2 hours'),(c,at_time-interval '15 min',at_time+interval '2 hours'),(d,at_time-interval '15 min',at_time+interval '2 hours');
 SET LOCAL ROLE app_user;

 PERFORM set_config('app.user_id',a::text,true);
 ASSERT app.set_booking_commission_choice(bid,0)='saved';
 PERFORM set_config('app.user_id',admin_id::text,true);
 r:=app.admin_open_network_quote_round(ref,ARRAY[b,c,d]); ASSERT r IS NOT NULL;
 PERFORM set_config('app.user_id',b::text,true);
 data:=app.my_network_quote_invites();bi:=(data#>>'{0,id}')::uuid;
 ASSERT app.answer_network_quote(bi,6500)='saved';
 PERFORM set_config('app.user_id',c::text,true);
 data:=app.my_network_quote_invites();ci:=(data#>>'{0,id}')::uuid;
 PERFORM set_config('app.user_id',p::text,true);
 ASSERT app.passenger_network_quote_choices(ref)->>'state'='none';
 ASSERT app.passenger_choose_network_quote(ref,bi,6500)='unavailable';
 PERFORM set_config('app.user_id',q::text,true);
 ASSERT app.passenger_network_quote_choices(ref) IS NULL;
 PERFORM set_config('app.user_id',a::text,true);
 ASSERT app.publish_network_quotes(ref,ARRAY[bi,ci])='unavailable'; -- C n'a pas répondu
 PERFORM set_config('app.user_id',c::text,true);
 ASSERT app.answer_network_quote(ci,7500)='saved';
 PERFORM set_config('app.user_id',d::text,true);
 data:=app.my_network_quote_invites();di:=(data#>>'{0,id}')::uuid;
 ASSERT app.answer_network_quote(di,8000)='saved';
 PERFORM set_config('app.user_id',admin_id::text,true);
 ASSERT app.publish_network_quotes(ref,ARRAY[bi,ci])='unavailable'; -- référent seul
 PERFORM set_config('app.user_id',a::text,true);
 data:=app.network_quote_owner_publication(ref);
 ASSERT jsonb_array_length(data->'items')=3 AND data->>'state'='ready';
 ASSERT app.publish_network_quotes(ref,ARRAY[bi,bi])='unavailable';
 ASSERT app.publish_network_quotes(ref,ARRAY[bi,ci])='published';
 ASSERT app.publish_network_quotes(ref,ARRAY[ci])='unavailable'; -- publication figée
 PERFORM set_config('app.user_id',p::text,true);
 data:=app.passenger_network_quote_choices(ref);
 ASSERT data->>'state'='open' AND jsonb_array_length(data->'items')=2;
 ASSERT data#>>'{items,0,total_cents}'='6500' AND data#>>'{items,1,total_cents}'='7500';
 ASSERT NOT ((data#>'{items,0}') ?| ARRAY['net_cents','commission_bp','driver_id','driver_phone','client_id','tracking_token']);
 ASSERT NOT (data ?| ARRAY['commission_bp','net_cents','client_id','passenger_user_id']);
 PERFORM set_config('app.user_id',q::text,true);
 ASSERT app.passenger_network_quote_choices(ref) IS NULL;
 ASSERT app.passenger_choose_network_quote(ref,bi,6500)='unavailable';
 PERFORM set_config('app.user_id',p::text,true);
 ASSERT app.passenger_choose_network_quote(ref,di,8000)='unavailable'; -- offre non publiée
 ASSERT app.passenger_choose_network_quote(ref,bi,6400)='unavailable';
 ASSERT app.passenger_choose_network_quote(ref,bi,6500)='saved';
 ASSERT app.passenger_choose_network_quote(ref,bi,6500)='saved'; -- reprise sûre
 ASSERT app.passenger_choose_network_quote(ref,ci,7500)='unavailable';
 ASSERT app.passenger_network_quote_choices(ref)->>'selected_id'=bi::text;
 PERFORM set_config('app.user_id',a::text,true);
 ASSERT app.network_quote_owner_publication(ref)->>'selected_id'=bi::text;
 ASSERT (SELECT count(*) FROM app.notifications WHERE title='Choix tarifaire du passager')=1;
 -- Seulement le détenteur peut préparer la sélection, au montant exact.
 ASSERT app.review_selected_network_quote(ref,ci,7500)='unavailable';
 ASSERT app.review_selected_network_quote(ref,bi,6400)='unavailable';
 ASSERT app.network_quote_review(ref)->>'state'='awaiting_owner';
 PERFORM set_config('app.user_id',q::text,true);
 ASSERT app.network_quote_review(ref) IS NULL;
 ASSERT app.review_selected_network_quote(ref,bi,6500)='unavailable';
 PERFORM set_config('app.user_id',admin_id::text,true);
 ASSERT app.admin_check_selected_network_quote(ref,bi,6500)='unavailable';
 ASSERT app.review_selected_network_quote(ref,bi,6500)='unavailable';
 PERFORM set_config('app.user_id',a::text,true);
 ASSERT app.review_selected_network_quote(ref,bi,6500)='saved';
 ASSERT app.review_selected_network_quote(ref,bi,6500)='saved';
 data:=app.network_quote_review(ref);
 ASSERT data->>'state'='awaiting_admin' AND data->>'price_changed'='true';
 PERFORM set_config('app.user_id',p::text,true);
 data:=app.network_quote_review(ref);
 ASSERT data->>'state'='awaiting_admin' AND NOT(data ?| ARRAY['price_changed','net_cents','commission_bp','current_cents','driver_id']);
 ASSERT app.admin_check_selected_network_quote(ref,bi,6500)='unavailable';
 RESET ROLE;
 INSERT INTO app.unavailabilities(driver_id,starts_at,ends_at) VALUES(b,at_time-interval '10 min',at_time+interval '1 hour');
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',admin_id::text,true);
 ASSERT app.admin_check_selected_network_quote(ref,bi,6500)='ineligible';
 RESET ROLE; DELETE FROM app.unavailabilities WHERE driver_id=b;
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',admin_id::text,true);
 ASSERT app.admin_check_selected_network_quote(ref,bi,6500)='checked';
 ASSERT app.admin_check_selected_network_quote(ref,bi,6500)='checked';
 ASSERT app.network_quote_review(ref)->>'state'='checked';
 ASSERT app.network_quote_review(ref)->>'price_changed'='true';
 PERFORM set_config('app.user_id',p::text,true);
 ASSERT app.network_quote_review(ref)->>'can_finalize'='false';
 ASSERT app.passenger_confirm_network_quote(ref,bi,6500)='price_changed';
 data:=app.network_quote_review(ref);
 ASSERT data#>>'{reprice,previous_cents}'='7000' AND data#>>'{reprice,new_cents}'='6500' AND data#>>'{reprice,state}'='ready';
 ASSERT app.passenger_consent_network_reprice(ref,bi,6900,6500)='unavailable';
 ASSERT app.passenger_consent_network_reprice(ref,bi,7000,6400)='unavailable';
 PERFORM set_config('app.user_id',q::text,true);
 ASSERT app.network_quote_review(ref) IS NULL;
 ASSERT app.passenger_consent_network_reprice(ref,bi,7000,6500)='unavailable';
 PERFORM set_config('app.user_id',a::text,true);
 ASSERT app.passenger_consent_network_reprice(ref,bi,7000,6500)='unavailable';
 PERFORM set_config('app.user_id',p::text,true);
 RESET ROLE;
 INSERT INTO app.documents(booking_id,kind,recipient_label,number) VALUES(bid,'devis','Test','D-TEST');
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',p::text,true);
 ASSERT app.network_quote_review(ref)#>>'{reprice,state}'='blocked';
 ASSERT app.passenger_consent_network_reprice(ref,bi,7000,6500)='unavailable';
 RESET ROLE; DELETE FROM app.documents WHERE booking_id=bid;
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',p::text,true);
 ASSERT app.passenger_consent_network_reprice(ref,bi,7000,6500)='saved';
 ASSERT app.passenger_consent_network_reprice(ref,bi,7000,6500)='saved';
 ASSERT app.network_quote_review(ref)#>>'{reprice,state}'='consented';
 blocked:=false; BEGIN PERFORM 1 FROM app.network_quote_reprice_consents; EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END; ASSERT blocked;
 PERFORM set_config('app.user_id',admin_id::text,true);
 ASSERT app.network_quote_review(ref)#>>'{reprice,state}'='consented';
 ASSERT app.network_quote_comparison(ref)->>'has_final_consent'='true';
 ASSERT app.admin_send_selected_network_offer(ref,bi,6500)='unavailable';
 RESET ROLE;
 ASSERT (SELECT count(*) FROM app.network_quote_reprice_consents WHERE round_id=r)=1;
 ASSERT (SELECT count(*) FROM app.audit_logs WHERE entity_id=bid AND action='network.reprice_consent')=1;
 ASSERT NOT EXISTS(SELECT 1 FROM app.network_quote_finalizations WHERE round_id=r);
 ASSERT NOT EXISTS(SELECT 1 FROM app.shares WHERE booking_id=bid);
 ASSERT (SELECT price_version_id FROM app.bookings WHERE id=bid)=pv;
 ASSERT (SELECT total_cents FROM app.price_versions WHERE id=pv)=7000;
 ASSERT (SELECT status FROM app.bookings WHERE id=bid)='confirmed';
 ASSERT NOT EXISTS(SELECT 1 FROM app.ledger_transactions WHERE booking_id=bid);
 UPDATE app.network_quote_rounds SET created_at=now()-interval '2 hours',expires_at=now()-interval '1 minute' WHERE id=r;
 blocked:=false; BEGIN
 INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,commission_bp) VALUES(bid,a,c,0);
 EXCEPTION WHEN raise_exception THEN blocked:=true; END; ASSERT blocked;
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',p::text,true);
 ASSERT app.network_quote_review(ref)#>>'{reprice,state}'='stale';
 RESET ROLE;

 RAISE EXCEPTION 'TESTS_OK';
END $test$;
