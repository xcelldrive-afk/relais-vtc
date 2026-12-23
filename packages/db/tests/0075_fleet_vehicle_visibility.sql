DO $test$
DECLARE a uuid:='11111111-1111-4111-8111-111111111111';b uuid:='22222222-2222-4222-8222-222222222222';c uuid:='33333333-3333-4333-8333-333333333333';d uuid:='44444444-4444-4444-8444-444444444444'; f uuid;g uuid;br uuid;cr uuid;inv uuid;va uuid;vb uuid;vc uuid;sid uuid;old_sid uuid;ctx uuid;old_ctx uuid;req uuid;r jsonb;blocked boolean;
BEGIN
 INSERT INTO app.profiles(id,display_name,role) VALUES(a,'A fictif','driver'),(b,'B fictif','driver'),(c,'C fictif','driver'),(d,'D fictif','driver');
 INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'share-a','A test','verified'),(b,'share-b','B test','verified'),(c,'share-c','C test','verified'),(d,'share-d','D test','pending');
 INSERT INTO app.vehicles(driver_id,make,model,plate,is_active,luggage_capacity,photo_keys) VALUES(a,'Tesla','Y','AA-123-BB',false,2,ARRAY['private-photo']) RETURNING id INTO va;
 INSERT INTO app.vehicles(driver_id,make,model,plate,is_active,luggage_capacity) VALUES(b,'Mercedes','V','CC-456-DD',true,6) RETURNING id INTO vb;
 INSERT INTO app.vehicles(driver_id,make,model,plate,is_active) VALUES(c,'Kia','Niro','EE-789-FF',false) RETURNING id INTO vc;
 SET LOCAL ROLE app_user;PERFORM set_config('app.user_id',b::text,true);br:=app.fleet_reference();
 PERFORM set_config('app.user_id',c::text,true);cr:=app.fleet_reference();ASSERT app.create_fleet('Autre équipe')='created';g:=(app.my_fleets()->'teams'->0->>'id')::uuid;
 PERFORM set_config('app.user_id',a::text,true);ASSERT app.create_fleet('Équipe A')='created';f:=(app.my_fleets()->'teams'->0->>'id')::uuid;
 ASSERT app.invite_fleet_member(f,br)='invited';inv:=(app.my_fleets()->'teams'->0->'invites'->0->>'id')::uuid;
 PERFORM set_config('app.user_id',b::text,true);ASSERT app.accept_fleet_invite(inv)='accepted';
 r:=app.fleet_vehicle_directory(f);ASSERT r->'shared'='[]'::jsonb AND r->'own'->0->>'id'=vb::text;
 ASSERT app.fleet_vehicle_directory(g) IS NULL;ASSERT app.share_fleet_vehicle(f,va,(app.fleet_vehicle_directory(f)->>'consent_context')::uuid,(app.fleet_vehicle_directory(f)->'own'->0->>'share_version')::uuid)='unavailable';ASSERT app.share_fleet_vehicle(g,vb,(app.fleet_vehicle_directory(g)->>'consent_context')::uuid,NULL)='unavailable';
 PERFORM set_config('app.user_id',a::text,true);ASSERT app.share_fleet_vehicle(f,vb,(app.fleet_vehicle_directory(f)->>'consent_context')::uuid,(app.fleet_vehicle_directory(f)->'own'->0->>'share_version')::uuid)='unavailable';ASSERT app.share_fleet_vehicle(f,va,(app.fleet_vehicle_directory(f)->>'consent_context')::uuid,(app.fleet_vehicle_directory(f)->'own'->0->>'share_version')::uuid)='shared';ASSERT app.share_fleet_vehicle(f,va,(app.fleet_vehicle_directory(f)->>'consent_context')::uuid,(app.fleet_vehicle_directory(f)->'own'->0->>'share_version')::uuid)='existing';
 r:=app.fleet_vehicle_directory(f);sid:=(r->'own'->0->>'share_id')::uuid;ASSERT sid IS NOT NULL;
 PERFORM set_config('app.user_id',b::text,true);r:=app.fleet_vehicle_directory(f);ASSERT r->'shared'->0->>'make'='Tesla' AND r->'shared'->0->>'owner'='A test' AND r->'shared'->0->>'luggage'='2';
 ASSERT NOT (r->'shared'->0 ? 'plate') AND NOT (r->'shared'->0 ? 'vehicle_id') AND NOT (r->'shared'->0 ? 'active') AND (r->'shared')::text NOT LIKE '%private-photo%' AND (r->'shared')::text NOT LIKE '%AA-123-BB%';
 ASSERT app.revoke_fleet_vehicle(f,sid)='unavailable';
 ctx:=(app.fleet_vehicle_directory(f)->>'consent_context')::uuid;old_ctx:=ctx;ASSERT app.share_fleet_vehicle(f,vb,ctx,req)='shared';old_sid:=(app.fleet_vehicle_directory(f)->'own'->0->>'share_id')::uuid;
 PERFORM set_config('app.user_id',c::text,true);ASSERT app.fleet_vehicle_directory(f) IS NULL;ASSERT app.revoke_fleet_vehicle(f,old_sid)='unavailable';ASSERT app.fleet_vehicle_directory(g)->'shared'='[]'::jsonb;
 PERFORM set_config('app.user_id',a::text,true);ASSERT app.revoke_fleet_vehicle(f,old_sid)='unavailable';ASSERT app.fleet_vehicle_directory(f)->'shared'->0->>'owner'='B test';
 PERFORM set_config('app.user_id',b::text,true);ASSERT app.revoke_fleet_vehicle(f,old_sid)='revoked';ASSERT app.revoke_fleet_vehicle(f,old_sid)='existing';ASSERT app.share_fleet_vehicle(f,vb,ctx,req)='stale';ASSERT app.share_fleet_vehicle(f,vb,(app.fleet_vehicle_directory(f)->>'consent_context')::uuid,(app.fleet_vehicle_directory(f)->'own'->0->>'share_version')::uuid)='shared';sid:=(app.fleet_vehicle_directory(f)->'own'->0->>'share_id')::uuid;ASSERT sid<>old_sid;
 ASSERT app.revoke_fleet_vehicle(f,old_sid)='existing';ASSERT app.fleet_vehicle_directory(f)->'own'->0->>'share_id'=sid::text;
 RESET ROLE; UPDATE app.drivers SET status='pending' WHERE id=b;SET LOCAL ROLE app_user;
 ASSERT app.fleet_vehicle_directory(f)->'can_share'='false'::jsonb;ASSERT app.fleet_vehicle_directory(f)->'shared'='[]'::jsonb;ASSERT app.revoke_fleet_vehicle(f,sid)='revoked';ASSERT app.share_fleet_vehicle(f,vb,(app.fleet_vehicle_directory(f)->>'consent_context')::uuid,(app.fleet_vehicle_directory(f)->'own'->0->>'share_version')::uuid)='unavailable';
 RESET ROLE;UPDATE app.drivers SET status='verified' WHERE id=b;SET LOCAL ROLE app_user;
 ASSERT app.share_fleet_vehicle(f,vb,(app.fleet_vehicle_directory(f)->>'consent_context')::uuid,(app.fleet_vehicle_directory(f)->'own'->0->>'share_version')::uuid)='shared';ASSERT app.remove_fleet_member(f,b)='removed';ASSERT app.fleet_vehicle_directory(f) IS NULL;
 PERFORM set_config('app.user_id',a::text,true);ASSERT app.fleet_vehicle_directory(f)->'shared'='[]'::jsonb;ASSERT app.invite_fleet_member(f,br)='invited';inv:=(app.my_fleets()->'teams'->0->'invites'->0->>'id')::uuid;
 PERFORM set_config('app.user_id',b::text,true);ASSERT app.accept_fleet_invite(inv)='accepted';ASSERT app.fleet_vehicle_directory(f)->'own'->0->>'share_id' IS NULL;ASSERT app.share_fleet_vehicle(f,vb,old_ctx,gen_random_uuid())='stale';ASSERT app.share_fleet_vehicle(f,vb,(app.fleet_vehicle_directory(f)->>'consent_context')::uuid,(app.fleet_vehicle_directory(f)->'own'->0->>'share_version')::uuid)='shared';
 RESET ROLE;UPDATE app.vehicles SET plate='CC-111-DD' WHERE id=vb;SET LOCAL ROLE app_user;ASSERT app.fleet_vehicle_directory(f)->'own'->0->>'share_id' IS NULL;
 PERFORM set_config('app.user_id',a::text,true);ASSERT app.fleet_vehicle_directory(f)->'shared'='[]'::jsonb;
 -- La suspension du responsable masque les données de tous sans empêcher le retrait.
 RESET ROLE;UPDATE app.drivers SET status='pending' WHERE id=a;SET LOCAL ROLE app_user;PERFORM set_config('app.user_id',b::text,true);
 ASSERT app.fleet_vehicle_directory(f)->'shared'='[]'::jsonb AND app.fleet_vehicle_directory(f)->'can_share'='false'::jsonb;
 RESET ROLE;UPDATE app.drivers SET status='verified' WHERE id=a;SET LOCAL ROLE app_user;
 ASSERT app.share_fleet_vehicle(f,vb,(app.fleet_vehicle_directory(f)->>'consent_context')::uuid,(app.fleet_vehicle_directory(f)->'own'->0->>'share_version')::uuid)='shared';
 sid:=(app.fleet_vehicle_directory(f)->'own'->0->>'share_id')::uuid;
 RESET ROLE;UPDATE app.vehicles SET driver_id=c WHERE id=vb;UPDATE app.vehicles SET driver_id=b WHERE id=vb;SET LOCAL ROLE app_user;
 ASSERT app.fleet_vehicle_directory(f)->'own'->0->>'share_id' IS NULL;ASSERT app.revoke_fleet_vehicle(f,sid)='existing';
 -- La suppression d'un véhicule sans autre dépendance n'est pas empêchée par la visibilité.
 PERFORM set_config('app.user_id',c::text,true);ASSERT app.share_fleet_vehicle(g,vc,g,NULL)='shared';sid:=(app.fleet_vehicle_directory(g)->'own'->0->>'share_id')::uuid;
 DELETE FROM app.vehicles WHERE id=vc;ASSERT app.fleet_vehicle_directory(g)->'own'='[]'::jsonb;ASSERT app.revoke_fleet_vehicle(g,sid)='existing';
 blocked:=false;BEGIN PERFORM 1 FROM app.fleet_vehicle_shares;EXCEPTION WHEN insufficient_privilege THEN blocked:=true;END;ASSERT blocked;
 RESET ROLE;ASSERT (SELECT is_active FROM app.vehicles WHERE id=va)=false;ASSERT (SELECT is_active FROM app.vehicles WHERE id=vb)=true;ASSERT NOT EXISTS(SELECT 1 FROM app.bookings);ASSERT NOT EXISTS(SELECT 1 FROM app.ledger_transactions);
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
