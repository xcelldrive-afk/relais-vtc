DO $test$
DECLARE
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  manager_id uuid := '22222222-2222-2222-2222-222222222222';
  booker_id uuid := '33333333-3333-3333-3333-333333333333';
  outsider uuid := '44444444-4444-4444-4444-444444444444';
  ref_m uuid; ref_b uuid; ref_o uuid; org uuid; other_org uuid; center uuid; draft uuid;
  v uuid; prev uuid;
  depart timestamp := (now() AT TIME ZONE 'Europe/Paris') + interval '2 days';
BEGIN
  INSERT INTO app.profiles(id,display_name,role) VALUES(admin_id,'Admin','admin');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id',manager_id::text,true);
  ref_m := app.business_register_account();
  PERFORM set_config('app.user_id',booker_id::text,true);
  ref_b := app.business_register_account();
  PERFORM set_config('app.user_id',outsider::text,true);
  ref_o := app.business_register_account();
  PERFORM set_config('app.user_id',admin_id::text,true);
  org := app.admin_create_business_org('Société Approval',ref_m);
  other_org := app.admin_create_business_org('Société Externe',ref_o);
  PERFORM app.admin_set_business_member(org,ref_b,'booker');
  PERFORM set_config('app.user_id',manager_id::text,true);
  center := app.business_create_cost_center(org,'OPS','Exploitation');
  PERFORM set_config('app.user_id',booker_id::text,true);
  draft := app.business_save_ride_draft(org,NULL,center,depart,'Gare Nantes','Aéroport Nantes',2);
  SELECT review_version INTO v FROM app.business_ride_drafts WHERE id=draft;
  PERFORM app.business_transition_ride_draft(org,draft,v,'submit',NULL);
  SELECT review_version INTO v FROM app.business_ride_drafts WHERE id=draft;
  ASSERT (SELECT approval_state='submitted' FROM app.business_ride_drafts WHERE id=draft);
  BEGIN
    PERFORM app.business_transition_ride_draft(org,draft,v,'approve',NULL);
    RAISE EXCEPTION 'Réservant a approuvé';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM app.business_save_ride_draft(org,draft,center,depart,'Gare Nantes','Aéroport Nantes',3);
    RAISE EXCEPTION 'Brouillon soumis modifiable';
  EXCEPTION WHEN check_violation THEN NULL; END;
  PERFORM set_config('app.user_id',outsider::text,true);
  BEGIN
    PERFORM app.business_transition_ride_draft(org,draft,v,'approve',NULL);
    RAISE EXCEPTION 'Approbation intersociété';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id',manager_id::text,true);
  BEGIN
    PERFORM app.business_transition_ride_draft(org,draft,v,'return',' ');
    RAISE EXCEPTION 'Retour sans motif accepté';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM app.business_transition_ride_draft(org,draft,v,'return',' Préciser le terminal ');
  ASSERT (SELECT approval_state='needs_changes' AND review_note='Préciser le terminal' FROM app.business_ride_drafts WHERE id=draft);
  prev := v;
  PERFORM set_config('app.user_id',booker_id::text,true);
  PERFORM app.business_save_ride_draft(org,draft,center,depart,'Gare Nantes','Terminal Nantes',3);
  SELECT review_version INTO v FROM app.business_ride_drafts WHERE id=draft;
  PERFORM app.business_transition_ride_draft(org,draft,v,'submit',NULL);
  SELECT review_version INTO v FROM app.business_ride_drafts WHERE id=draft;
  ASSERT v<>prev;
  PERFORM set_config('app.user_id',manager_id::text,true);
  BEGIN
    PERFORM app.business_transition_ride_draft(org,draft,prev,'approve',NULL);
    RAISE EXCEPTION 'Décision fondée sur une ancienne version acceptée';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  PERFORM app.business_transition_ride_draft(org,draft,v,'approve',NULL);
  ASSERT (SELECT approval_state='approved' AND review_note IS NULL AND passengers=3 FROM app.business_ride_drafts WHERE id=draft);
  BEGIN
    PERFORM app.business_save_ride_draft(org,draft,center,depart,'Gare Nantes','Aéroport Nantes',2);
    RAISE EXCEPTION 'Brouillon validé modifiable';
  EXCEPTION WHEN check_violation THEN NULL; END;
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
