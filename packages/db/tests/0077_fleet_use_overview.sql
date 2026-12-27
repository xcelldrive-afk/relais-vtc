DO $test$
DECLARE a uuid:='11111111-1111-4111-8111-111111111111';b uuid:='22222222-2222-4222-8222-222222222222';c uuid:='33333333-3333-4333-8333-333333333333';f uuid;g uuid;br uuid;cr uuid;inv uuid;va uuid;vc uuid;sa uuid;sc uuid;bc uuid;cc uuid;prop uuid;p2 uuid;start_at timestamptz:=now()+interval '2 days';end_at timestamptz:=now()+interval '2 days 4 hours';r jsonb;absence uuid;bid uuid:=gen_random_uuid();pv uuid:=gen_random_uuid();blocked boolean;
BEGIN
 INSERT INTO app.profiles(id,display_name,role) VALUES(a,'A fictif','driver'),(b,'B fictif','driver'),(c,'C fictif','driver');
 INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'overview-a','A test','verified'),(b,'overview-b','B test','verified'),(c,'overview-c','C test','verified');
 INSERT INTO app.vehicles(driver_id,make,model,plate,is_active) VALUES(a,'Tesla','Y','AA-123-BB',false) RETURNING id INTO va;
 INSERT INTO app.vehicles(driver_id,make,model,plate,is_active) VALUES(c,'Kia','Niro','CC-456-DD',true) RETURNING id INTO vc;
 SET LOCAL ROLE app_user;PERFORM set_config('app.user_id',b::text,true);br:=app.fleet_reference();
 PERFORM set_config('app.user_id',c::text,true);cr:=app.fleet_reference();ASSERT app.create_fleet('Équipe C')='created';g:=(app.my_fleets()->'teams'->0->>'id')::uuid;ASSERT app.invite_fleet_member(g,br)='invited';inv:=(app.my_fleets()->'teams'->0->'invites'->0->>'id')::uuid;
 PERFORM set_config('app.user_id',b::text,true);ASSERT app.accept_fleet_invite(inv)='accepted';cc:=(app.fleet_vehicle_directory(g)->>'consent_context')::uuid;
 PERFORM set_config('app.user_id',a::text,true);ASSERT app.create_fleet('Équipe A')='created';f:=(app.my_fleets()->'teams'->0->>'id')::uuid;ASSERT app.invite_fleet_member(f,br)='invited';inv:=(app.my_fleets()->'teams'->0->'invites'->0->>'id')::uuid;
 ASSERT app.share_fleet_vehicle(f,va,f,NULL)='shared';sa:=(app.fleet_vehicle_directory(f)->'own'->0->>'share_id')::uuid;
 PERFORM set_config('app.user_id',b::text,true);ASSERT app.accept_fleet_invite(inv)='accepted';bc:=(app.fleet_vehicle_directory(f)->>'consent_context')::uuid;
 PERFORM set_config('app.user_id',c::text,true);ASSERT app.share_fleet_vehicle(g,vc,g,NULL)='shared';sc:=(app.fleet_vehicle_directory(g)->'own'->0->>'share_id')::uuid;
 ASSERT app.propose_fleet_vehicle_use(g,sc,cc,gen_random_uuid(),end_at,end_at+interval '2 hours')='proposed';p2:=(app.fleet_use_directory(g)->'proposals'->0->>'id')::uuid;
 PERFORM set_config('app.user_id',a::text,true);ASSERT app.propose_fleet_vehicle_use(f,sa,bc,gen_random_uuid(),start_at,end_at)='proposed';prop:=(app.fleet_use_directory(f)->'proposals'->0->>'id')::uuid;
 PERFORM set_config('app.user_id',b::text,true);ASSERT app.accept_fleet_vehicle_use(f,prop)='accepted';
 r:=app.my_fleet_use_overview('active',1);ASSERT r->'counts'->>'active'='2' AND r->'counts'->>'pending'='1' AND r->'counts'->>'agreed'='1' AND r->'counts'->>'review'='0';
 ASSERT r->'items'->0->>'agenda'='clear';ASSERT r->'items'->1->>'agenda' IS NULL;
 INSERT INTO app.unavailabilities(driver_id,starts_at,ends_at,label) VALUES(b,start_at,end_at,'motif secret') RETURNING id INTO absence;
 r:=app.my_fleet_use_overview('review',1);ASSERT r->'counts'->>'review'='1' AND r->'counts'->>'agreed'='0' AND r->>'matched'='1';
 ASSERT r->'items'->0->>'agenda'='conflict' AND r->'items'->0->>'status'='accepted' AND r::text NOT LIKE '%motif secret%';
 PERFORM set_config('app.user_id',a::text,true);r:=app.my_fleet_use_overview('active',1);ASSERT r->'counts'->>'review'='0' AND r->'counts'->>'agreed'='1' AND r->'items'->0->>'agenda' IS NULL;
 ASSERT r::text NOT LIKE '%motif secret%' AND r::text NOT LIKE '%AA-123-BB%';ASSERT app.my_fleet_use_overview('review',1)->>'matched'='0';
 PERFORM set_config('app.user_id',a::text,true);ASSERT app.invite_fleet_member(f,cr)='invited';inv:=(app.my_fleets()->'teams'->0->'invites'->0->>'id')::uuid;
 PERFORM set_config('app.user_id',c::text,true);ASSERT app.accept_fleet_invite(inv)='accepted';r:=app.my_fleet_use_overview('active',1);ASSERT r->'counts'->>'active'='1' AND r->'items'->0->>'id'=p2::text AND r->'items'->0->>'agenda' IS NULL;
 PERFORM set_config('app.user_id',b::text,true);DELETE FROM app.unavailabilities WHERE id=absence;
 ASSERT app.my_fleet_use_overview('review',1)->>'matched'='0';
 RESET ROLE;UPDATE app.drivers SET status='pending' WHERE id=b;SET LOCAL ROLE app_user;PERFORM set_config('app.user_id',b::text,true);
 r:=app.my_fleet_use_overview('review',1);ASSERT r->>'matched'='2' AND r->'items'->0->>'status'='suspended' AND r->'items'->0->>'agenda' IS NULL;
 RESET ROLE;UPDATE app.drivers SET status='verified' WHERE id=b;
 INSERT INTO app.bookings(id,owner_driver_id,source,pickup_at,pickup_address,dropoff_address) VALUES(bid,b,'public',start_at+interval '1 hour','SECRET A','SECRET B');INSERT INTO app.price_versions(id,booking_id,total_cents,distance_m,duration_s,created_by) VALUES(pv,bid,4000,10000,1800,b);UPDATE app.bookings SET price_version_id=pv,status='confirmed' WHERE id=bid;
 SET LOCAL ROLE app_user;PERFORM set_config('app.user_id',b::text,true);r:=app.my_fleet_use_overview('review',1);ASSERT r->>'matched'='1' AND r->'items'->0->>'agenda'='conflict' AND r::text NOT LIKE '%SECRET A%';
 ASSERT app.end_fleet_vehicle_use(f,prop)='ended';ASSERT app.my_fleet_use_overview('review',1)->>'matched'='0';ASSERT app.my_fleet_use_overview('history',1)->>'matched'='1';
 ASSERT app.remove_fleet_member(g,b)='removed';ASSERT app.my_fleet_use_overview('active',1)->>'matched'='0';ASSERT app.my_fleet_use_overview('history',1)->>'matched'='1';
 -- Pagination et séparation de tous les éléments historiques.
 RESET ROLE;INSERT INTO app.fleet_vehicle_use_proposals(fleet_id,share_id,vehicle_key,owner_id,recipient_id,recipient_member_id,request_id,starts_at,ends_at,expires_at,ended_at,ended_reason)
 SELECT f,sa,va,a,b,bc,gen_random_uuid(),start_at+i*interval '1 hour',end_at+i*interval '1 hour',now(),now(),'owner' FROM generate_series(1,21) i;
 SET LOCAL ROLE app_user;PERFORM set_config('app.user_id',b::text,true);r:=app.my_fleet_use_overview('history',1);ASSERT r->>'matched'='22' AND jsonb_array_length(r->'items')=20 AND r->'counts'->>'history'='22';ASSERT jsonb_array_length(app.my_fleet_use_overview('history',2)->'items')=2;
 ASSERT NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'items') x JOIN jsonb_array_elements(app.my_fleet_use_overview('history',2)->'items') y ON x->>'id'=y->>'id');
 blocked:=false;BEGIN PERFORM app.my_fleet_use_overview('bogus',1);EXCEPTION WHEN invalid_parameter_value THEN blocked:=true;END;ASSERT blocked;
 RESET ROLE;ASSERT (SELECT count(*) FROM app.bookings)=1;ASSERT NOT EXISTS(SELECT 1 FROM app.ledger_transactions);
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
