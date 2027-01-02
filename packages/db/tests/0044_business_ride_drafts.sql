DO $test$
DECLARE
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  manager_a uuid := '22222222-2222-2222-2222-222222222222';
  manager_b uuid := '33333333-3333-3333-3333-333333333333';
  booker_a uuid := '44444444-4444-4444-4444-444444444444';
  other_booker uuid := '55555555-5555-5555-5555-555555555555';
  ref_a uuid; ref_b uuid; ref_booker uuid; ref_other uuid;
  org_a uuid; org_b uuid; center_a uuid; center_b uuid; draft uuid;
  depart timestamp := (now() AT TIME ZONE 'Europe/Paris') + interval '2 days';
BEGIN
  INSERT INTO app.profiles(id,display_name,role) VALUES(admin_id,'Admin','admin');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',manager_a::text,true);
  ref_a := app.business_register_account();
  PERFORM set_config('app.user_id',manager_b::text,true);
  ref_b := app.business_register_account();
  PERFORM set_config('app.user_id',booker_a::text,true);
  ref_booker := app.business_register_account();
  PERFORM set_config('app.user_id',other_booker::text,true);
  ref_other := app.business_register_account();
  PERFORM set_config('app.user_id',admin_id::text,true);
  org_a := app.admin_create_business_org('Société A',ref_a);
  org_b := app.admin_create_business_org('Société B',ref_b);
  PERFORM app.admin_set_business_member(org_a,ref_booker,'booker');
  PERFORM app.admin_set_business_member(org_a,ref_other,'booker');
  PERFORM set_config('app.user_id',manager_a::text,true);
  center_a := app.business_create_cost_center(org_a,'OPS','Exploitation A');
  PERFORM set_config('app.user_id',manager_b::text,true);
  center_b := app.business_create_cost_center(org_b,'OPS','Exploitation B');
  PERFORM set_config('app.user_id',booker_a::text,true);
  draft := app.business_save_ride_draft(org_a,NULL,center_a,depart,' Gare Nantes ','Aéroport Nantes',2);
  ASSERT (SELECT pickup='Gare Nantes' AND passengers=2 AND created_by=booker_a FROM app.business_ride_drafts WHERE id=draft);
  ASSERT draft=app.business_save_ride_draft(org_a,draft,center_a,depart,'Gare Nantes','Aéroport Nantes',3);
  ASSERT (SELECT passengers=3 FROM app.business_ride_drafts WHERE id=draft);
  BEGIN
    PERFORM app.business_save_ride_draft(org_a,NULL,center_b,depart,'Gare Nantes','Aéroport Nantes',2);
    RAISE EXCEPTION 'Centre tiers accepté';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM app.business_save_ride_draft(org_a,NULL,center_a,depart-interval '3 days','Gare Nantes','Aéroport Nantes',2);
    RAISE EXCEPTION 'Départ passé accepté';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM set_config('app.user_id',other_booker::text,true);
  ASSERT NOT EXISTS (SELECT 1 FROM app.business_ride_drafts WHERE id=draft);
  BEGIN
    PERFORM app.business_save_ride_draft(org_a,draft,center_a,depart,'Gare Nantes','Aéroport Nantes',2);
    RAISE EXCEPTION 'Brouillon tiers modifié';
  EXCEPTION WHEN no_data_found THEN NULL; END;
  PERFORM set_config('app.user_id',manager_b::text,true);
  ASSERT NOT EXISTS (SELECT 1 FROM app.business_ride_drafts WHERE id=draft);
  BEGIN
    PERFORM app.business_save_ride_draft(org_a,draft,center_a,depart,'Gare Nantes','Aéroport Nantes',2);
    RAISE EXCEPTION 'Brouillon hors société modifié';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id',manager_a::text,true);
  ASSERT (SELECT passengers=3 FROM app.business_ride_drafts WHERE id=draft);
  PERFORM app.business_archive_cost_center(org_a,center_a);
  ASSERT EXISTS (SELECT 1 FROM app.business_ride_drafts WHERE id=draft);
  BEGIN
    PERFORM app.business_save_ride_draft(org_a,NULL,center_a,depart,'Gare Nantes','Aéroport Nantes',2);
    RAISE EXCEPTION 'Centre archivé accepté';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM set_config('app.user_id',admin_id::text,true);
  PERFORM app.admin_set_business_member(org_a,ref_booker,'revoke');
  PERFORM set_config('app.user_id',booker_a::text,true);
  ASSERT NOT EXISTS (SELECT 1 FROM app.business_ride_drafts);
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
