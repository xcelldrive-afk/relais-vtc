DO $test$
DECLARE a uuid:='11111111-1111-4111-8111-111111111111'; b uuid:='22222222-2222-4222-8222-222222222222'; admin uuid:='33333333-3333-4333-8333-333333333333'; va uuid; vb uuid; entry uuid; r jsonb; blocked boolean; today date:=(now() AT TIME ZONE 'Europe/Paris')::date; req uuid:=gen_random_uuid(); req2 uuid:=gen_random_uuid(); req3 uuid:=gen_random_uuid();
BEGIN
 INSERT INTO app.profiles(id,display_name,role) VALUES(a,'A fictif','driver'),(b,'B fictif','driver'),(admin,'Admin fictif','admin');
 INSERT INTO app.drivers(id,slug,company_name,status) VALUES(a,'maintenance-a','A test','verified'),(b,'maintenance-b','B test','pending');
 INSERT INTO app.vehicles(driver_id,make,model,plate,is_active) VALUES(a,'Tesla','Y','AB-123-CD',false) RETURNING id INTO va;
 INSERT INTO app.vehicles(driver_id,make,model,plate,is_active) VALUES(b,'Mercedes','V','CD-456-EF',true) RETURNING id INTO vb;
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',a::text,true);
 r:=app.vehicle_maintenance_log(va,1); ASSERT r->>'count'='0' AND r->>'cost_count'='0';
 ASSERT app.add_vehicle_maintenance(vb,req,'entretien',today,1000,1234,'note')='unavailable';
 ASSERT app.add_vehicle_maintenance(va,req,'entretien',today,10000,12345,'Vidange')='created';
 ASSERT app.add_vehicle_maintenance(va,req,'entretien',today,10000,12345,'Vidange')='existing';
 ASSERT app.add_vehicle_maintenance(va,req,'entretien',today,10000,999,'Vidange')='conflict';
 ASSERT app.add_vehicle_maintenance(va,req2,'pneumatiques',today-2,9000,NULL,NULL)='created';
 ASSERT app.add_vehicle_maintenance(va,req3,'controle',today-1,NULL,0,NULL)='created';
 r:=app.vehicle_maintenance_log(va,1);ASSERT r->>'count'='3' AND r->>'cost_count'='2' AND r->>'total_cents'='12345' AND r->>'last_km'='10000';
 ASSERT r->'items'->0->>'note'='Vidange';entry:=(r->'items'->0->>'id')::uuid;
 ASSERT app.cancel_vehicle_maintenance(va,entry,'')='invalid';
 ASSERT app.cancel_vehicle_maintenance(va,entry,'Erreur de saisie')='cancelled';
 ASSERT app.cancel_vehicle_maintenance(va,entry,'Autre motif')='existing';
 r:=app.vehicle_maintenance_log(va,1);ASSERT r->>'count'='2' AND r->>'cost_count'='1' AND r->>'total_cents'='0' AND r->>'last_km'='9000' AND r->'items'->0->>'cancel_note'='Erreur de saisie';
 ASSERT app.vehicle_maintenance_log(va,2)->'items'='[]'::jsonb;
 blocked:=false; BEGIN PERFORM app.add_vehicle_maintenance(va,gen_random_uuid(),'entretien',today+1,10000,0,NULL); EXCEPTION WHEN invalid_parameter_value THEN blocked:=true; END; ASSERT blocked;
 blocked:=false; BEGIN PERFORM app.add_vehicle_maintenance(va,gen_random_uuid(),'entretien',today,-1,0,NULL); EXCEPTION WHEN invalid_parameter_value THEN blocked:=true; END; ASSERT blocked;
 blocked:=false; BEGIN PERFORM 1 FROM app.vehicle_maintenance_events; EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END; ASSERT blocked;
 PERFORM set_config('app.user_id',b::text,true);ASSERT app.vehicle_maintenance_log(va,1) IS NULL;ASSERT app.cancel_vehicle_maintenance(va,entry,'Test')='unavailable';
 PERFORM set_config('app.user_id',admin::text,true);ASSERT app.vehicle_maintenance_log(va,1) IS NULL;
 RESET ROLE;
 ASSERT (SELECT count(*) FROM app.vehicle_maintenance_events WHERE vehicle_id=va)=3;
 ASSERT (SELECT count(*) FROM app.vehicle_maintenance_cancellations WHERE event_id=entry)=1;
 ASSERT (SELECT is_active FROM app.vehicles WHERE id=va)=false;
 ASSERT NOT EXISTS(SELECT 1 FROM app.vehicle_operations WHERE vehicle_id=va);
 ASSERT NOT EXISTS(SELECT 1 FROM app.ledger_transactions);
 -- Plus d'une page : totaux globaux et aucune entrée reproduite entre pages.
 SET LOCAL ROLE app_user; PERFORM set_config('app.user_id',a::text,true);
 FOR i IN 1..22 LOOP
  ASSERT app.add_vehicle_maintenance(va,gen_random_uuid(),'autre',today-i,NULL,100,NULL)='created';
 END LOOP;
 r:=app.vehicle_maintenance_log(va,1); ASSERT r->>'count'='24' AND r->>'matched'='25' AND r->>'total_cents'='2200' AND jsonb_array_length(r->'items')=20;
 ASSERT jsonb_array_length(app.vehicle_maintenance_log(va,2)->'items')=5;
 ASSERT NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r->'items') x JOIN jsonb_array_elements(app.vehicle_maintenance_log(va,2)->'items') y ON x->>'id'=y->>'id');
 RESET ROLE;
 RAISE EXCEPTION 'TESTS_OK';
END $test$;
