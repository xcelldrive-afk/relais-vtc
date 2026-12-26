DO $test$
DECLARE
 admin_id uuid:='11111111-1111-4111-8111-111111111111'; a uuid:='22222222-2222-4222-8222-222222222222'; b uuid:='33333333-3333-4333-8333-333333333333'; c uuid:='44444444-4444-4444-8444-444444444444'; d uuid:='55555555-5555-4555-8555-555555555555';
 bid uuid:=gen_random_uuid(); pv uuid:=gen_random_uuid(); client uuid:=gen_random_uuid(); at_time timestamptz:=now()+interval '2 days'; ref text:='RV-2710-100001';
 r uuid; bi uuid; ci uuid; data jsonb; blocked boolean;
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
 INSERT INTO app.vehicles(driver_id,make,model,category,seats,is_active,luggage_capacity) SELECT v,'Test','Berline','berline',4,true,2 FROM unnest(ARRAY[b,c]) v;
 INSERT INTO app.driver_documents(driver_id,kind,storage_key,mime,status,expires_on)
 SELECT v,doc,'documents-chauffeur/'||v||'/'||doc||'.pdf','application/pdf','approved',CASE WHEN doc IN ('permis','registre_vtc') THEN NULL ELSE at_time::date+30 END
 FROM unnest(ARRAY[b,c]) v CROSS JOIN unnest(ARRAY['carte_vtc','permis','registre_vtc','assurance_rc']::app.driver_doc_kind[]) doc;
 INSERT INTO app.driver_pickup_zones(driver_id,zones) VALUES(b,ARRAY['nantes']),(c,ARRAY['nantes']);
 INSERT INTO app.driver_dispatch_windows(driver_id,starts_at,ends_at) VALUES(b,at_time-interval '15 min',at_time+interval '2 hours'),(c,at_time-interval '15 min',at_time+interval '2 hours');
 SET LOCAL ROLE app_user;
 PERFORM set_config('app.user_id',admin_id::text,true);
 ASSERT app.network_quote_comparison(ref)->>'state'='none';
 ASSERT app.admin_open_network_quote_round(ref,ARRAY[b,c]) IS NULL; -- commission manquante
 PERFORM set_config('app.user_id',a::text,true);
 ASSERT app.set_booking_commission_choice(bid,0)='saved';
 blocked:=false; BEGIN PERFORM app.admin_open_network_quote_round(ref,ARRAY[b,c]); EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END; ASSERT blocked;
 PERFORM set_config('app.user_id',admin_id::text,true);
 ASSERT app.admin_open_network_quote_round(ref,ARRAY[b,b]) IS NULL;
 ASSERT app.admin_open_network_quote_round(ref,ARRAY[b,d]) IS NULL;
 r:=app.admin_open_network_quote_round(ref,ARRAY[b,c]); ASSERT r IS NOT NULL;
 ASSERT app.admin_open_network_quote_round(ref,ARRAY[b,c]) IS NULL;
 data:=app.network_quote_comparison(ref); ASSERT data->>'state'='open' AND jsonb_array_length(data->'items')=2;
 PERFORM set_config('app.user_id',b::text,true);
 ASSERT app.network_quote_comparison(ref) IS NULL;
 ASSERT (SELECT count(*) FROM app.notifications WHERE link='/espace/propositions/comparaison')=1;
 data:=app.my_network_quote_invites(); ASSERT jsonb_array_length(data)=1;
 bi:=(data#>>'{0,id}')::uuid;
 ASSERT data#>>'{0,commission_bp}'='0' AND data#>>'{0,reference}'=ref;
 ASSERT position('SECRET' in data::text)=0 AND position('secret@' in data::text)=0 AND position('+336' in data::text)=0;
 ASSERT NOT ((data->0) ?| ARRAY['client_id','tracking_token','other_offers','price_version_id']);
 ASSERT app.answer_network_quote(bi,6500)='saved';
 ASSERT app.answer_network_quote(bi,6600)='unavailable'; -- offre immuable
 PERFORM set_config('app.user_id',c::text,true);
 data:=app.my_network_quote_invites(); ci:=(data#>>'{0,id}')::uuid; ASSERT jsonb_array_length(data)=1;
 ASSERT data#>>'{0,total_cents}' IS NULL AND position('6500' in data::text)=0;
 ASSERT app.answer_network_quote(bi,5000)='unavailable';
 ASSERT app.answer_network_quote(ci,7500)='saved';
 PERFORM set_config('app.user_id',d::text,true);
 ASSERT app.my_network_quote_invites()='[]'::jsonb AND app.network_quote_comparison(ref) IS NULL;
 ASSERT (SELECT count(*) FROM app.notifications WHERE link='/espace/propositions/comparaison')=0;
 blocked:=false; BEGIN PERFORM 1 FROM app.network_quote_invites; EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END; ASSERT blocked;
 blocked:=false; BEGIN PERFORM app.network_quote_snapshot(bid); EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END; ASSERT blocked;
 PERFORM set_config('app.user_id',a::text,true);
 data:=app.network_quote_comparison(ref);
 ASSERT (SELECT count(*) FROM app.notifications WHERE title='Réponse tarifaire réseau')=2;
 ASSERT data#>>'{items,0,total_cents}'='6500' AND data#>>'{items,1,total_cents}'='7500';
 ASSERT data#>>'{items,0,net_cents}'=(app.compute_split(6500,500,0)).driver_cents::text;
 ASSERT app.set_booking_commission_choice(bid,1000)='saved';
 ASSERT app.network_quote_comparison(ref)->>'state'='stale';
 PERFORM set_config('app.user_id',b::text,true); ASSERT app.my_network_quote_invites()='[]'::jsonb;
 PERFORM set_config('app.user_id',admin_id::text,true);
 r:=app.admin_open_network_quote_round(ref,ARRAY[b,c]); ASSERT r IS NOT NULL;
 ASSERT app.network_quote_comparison(ref)->>'state'='open';
 PERFORM set_config('app.user_id',b::text,true);
 data:=app.my_network_quote_invites(); bi:=(data#>>'{0,id}')::uuid;
 ASSERT data#>>'{0,commission_bp}'='1000';
 ASSERT app.answer_network_quote(bi,NULL)='saved';
 PERFORM set_config('app.user_id',admin_id::text,true);
 ASSERT EXISTS(SELECT 1 FROM jsonb_array_elements(app.network_quote_comparison(ref)->'items') x WHERE x->>'company'='BB' AND x->>'answered_at' IS NOT NULL AND x->>'total_cents' IS NULL);
 RESET ROLE;
 UPDATE app.network_quote_rounds SET created_at=now()-interval '31 min',expires_at=now()-interval '1 min' WHERE id=r;
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',c::text,true);
 ASSERT app.my_network_quote_invites()='[]'::jsonb;
 PERFORM set_config('app.user_id',a::text,true); ASSERT app.network_quote_comparison(ref)->>'state'='expired';
 RESET ROLE;
 ASSERT (SELECT assigned_driver_id FROM app.bookings WHERE id=bid) IS NULL;
 ASSERT (SELECT status FROM app.bookings WHERE id=bid)='confirmed';
 ASSERT NOT EXISTS(SELECT 1 FROM app.shares WHERE booking_id=bid);
 ASSERT (SELECT total_cents FROM app.price_versions WHERE id=pv)=7000;
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
