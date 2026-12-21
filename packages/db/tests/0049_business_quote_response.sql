DO $test$
DECLARE
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  manager_id uuid := '22222222-2222-2222-2222-222222222222';
  booker_id uuid := '33333333-3333-3333-3333-333333333333';
  outsider uuid := '44444444-4444-4444-4444-444444444444';
  ref_m uuid; ref_b uuid; ref_o uuid; org uuid; other_org uuid; center uuid; draft uuid; other_draft uuid;
  v uuid; sent timestamptz; published_amount integer;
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
  org := app.admin_create_business_org('Société demande',ref_m);
  other_org := app.admin_create_business_org('Société autre',ref_o);
  PERFORM app.admin_set_business_member(org,ref_b,'booker');
  ASSERT jsonb_array_length(app.admin_business_ops_queue())=0;
  PERFORM set_config('app.user_id',manager_id::text,true);
  center := app.business_create_cost_center(org,'OPS','Exploitation');
  PERFORM set_config('app.user_id',booker_id::text,true);
  draft := app.business_save_ride_draft(org,NULL,center,depart,'Gare Nantes','Aéroport Nantes',2);
  other_draft := app.business_save_ride_draft(org,NULL,center,depart,'Gare Nantes','Terminal Nantes',3);
  SELECT review_version INTO v FROM app.business_ride_drafts WHERE id=draft;
  PERFORM app.business_transition_ride_draft(org,draft,v,'submit',NULL);
  SELECT review_version INTO v FROM app.business_ride_drafts WHERE id=draft;
  PERFORM set_config('app.user_id',manager_id::text,true);
  BEGIN
    PERFORM app.business_send_to_ops(org,draft,v);
    RAISE EXCEPTION 'Demande non validée transmise';
  EXCEPTION WHEN check_violation THEN NULL; END;
  PERFORM app.business_transition_ride_draft(org,draft,v,'approve',NULL);
  SELECT review_version INTO v FROM app.business_ride_drafts WHERE id=draft;
  PERFORM set_config('app.user_id',admin_id::text,true);
  ASSERT jsonb_array_length(app.admin_business_ops_queue())=0;
  PERFORM set_config('app.user_id',booker_id::text,true);
  BEGIN
    PERFORM app.business_send_to_ops(org,draft,v);
    RAISE EXCEPTION 'Réservant a transmis';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM app.admin_business_ops_queue();
    RAISE EXCEPTION 'Réservant a lu la file';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id',outsider::text,true);
  BEGIN
    PERFORM app.business_send_to_ops(org,draft,v);
    RAISE EXCEPTION 'Transmission intersociété';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id',manager_id::text,true);
  PERFORM app.business_send_to_ops(org,draft,v);
  SELECT ops_sent_at INTO sent FROM app.business_ride_drafts WHERE id=draft;
  ASSERT sent IS NOT NULL;
  PERFORM app.business_send_to_ops(org,draft,v);
  ASSERT (SELECT ops_sent_at=sent AND ops_seen_at IS NULL FROM app.business_ride_drafts WHERE id=draft);
  BEGIN
    ASSERT (app.admin_business_ops_queue()->0->'quote'->>'response')='proceed';
  PERFORM app.admin_see_business_ops_request(org,draft);
    RAISE EXCEPTION 'Référent a marqué comme vue';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id',admin_id::text,true);
  ASSERT jsonb_array_length(app.admin_business_ops_queue())=1;
  ASSERT (app.admin_business_ops_queue()->0->>'id')::uuid=draft;
  BEGIN
    PERFORM app.admin_see_business_ops_request(org,other_draft);
    RAISE EXCEPTION 'Demande non transmise marquée';
  EXCEPTION WHEN no_data_found THEN NULL; END;
  BEGIN
    PERFORM app.admin_save_business_quote(org,other_draft,NULL,4000,depart - interval '1 day');
    RAISE EXCEPTION 'Devis sur une demande non transmise';
  EXCEPTION WHEN no_data_found THEN NULL; END;
  BEGIN
    PERFORM app.admin_save_business_quote(other_org,draft,NULL,4000,depart - interval '1 day');
    RAISE EXCEPTION 'Devis associé à la mauvaise entreprise';
  EXCEPTION WHEN no_data_found THEN NULL; END;
  BEGIN
    PERFORM app.admin_save_business_quote(org,draft,NULL,4000,depart);
    RAISE EXCEPTION 'Échéance égale au départ acceptée';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN
    PERFORM app.admin_save_business_quote(org,draft,NULL,0,depart - interval '1 day');
    RAISE EXCEPTION 'Montant nul accepté';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM set_config('app.user_id',manager_id::text,true);
  BEGIN
    PERFORM app.admin_save_business_quote(org,draft,NULL,4000,depart - interval '1 day');
    RAISE EXCEPTION 'Un référent a pu chiffrer';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM version FROM app.business_quote_drafts;
    RAISE EXCEPTION 'Accès direct aux devis';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id',admin_id::text,true);
  PERFORM app.admin_save_business_quote(org,draft,NULL,4000,depart - interval '1 day');
  ASSERT (app.admin_business_ops_queue()->0->'quote'->>'amount')::int=4000;
  ASSERT NOT (app.admin_business_ops_queue()->0->>'seen')::boolean;
  v := (app.admin_business_ops_queue()->0->'quote'->>'version')::uuid;
  PERFORM app.admin_save_business_quote(org,draft,v,4250,depart - interval '1 day');
  BEGIN
    PERFORM app.admin_save_business_quote(org,draft,v,4500,depart - interval '1 day');
    RAISE EXCEPTION 'Ancienne version acceptée';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  ASSERT (app.admin_business_ops_queue()->0->'quote'->>'amount')::int=4250;
  BEGIN
    PERFORM app.admin_publish_business_quote(org,draft,v);
    RAISE EXCEPTION 'Ancienne version publiée';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  v := (app.admin_business_ops_queue()->0->'quote'->>'version')::uuid;
  PERFORM set_config('app.user_id',manager_id::text,true);
  ASSERT NOT EXISTS (SELECT amount_cents FROM app.business_visible_quote(org,draft));
  BEGIN
    PERFORM app.admin_publish_business_quote(org,draft,v);
    RAISE EXCEPTION 'Publication par un référent';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id',admin_id::text,true);
  PERFORM app.admin_publish_business_quote(org,draft,v);
  PERFORM app.admin_publish_business_quote(org,draft,v);
  ASSERT (app.admin_business_ops_queue()->0->'quote'->>'published')::boolean;
  ASSERT NOT (app.admin_business_ops_queue()->0->>'seen')::boolean;
  BEGIN
    PERFORM app.admin_save_business_quote(org,draft,v,5000,depart - interval '1 day');
    RAISE EXCEPTION 'Devis présenté modifié';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
  PERFORM set_config('app.user_id',manager_id::text,true);
  BEGIN
    PERFORM app.business_respond_quote(other_org,draft,'proceed');
    RAISE EXCEPTION 'Réponse intersociété';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM app.business_respond_quote(org,draft,'proceed');
  PERFORM app.business_respond_quote(org,draft,'proceed');
  ASSERT (SELECT response FROM app.business_quote_responses WHERE org_id=org AND ride_id=draft)='proceed';
  BEGIN
    PERFORM app.business_respond_quote(org,draft,'decline');
    RAISE EXCEPTION 'Réponse écrasée';
  EXCEPTION WHEN serialization_failure THEN NULL; END;
  SELECT amount_cents INTO STRICT published_amount FROM app.business_visible_quote(org,draft);
  ASSERT published_amount=4250;
  PERFORM set_config('app.user_id',booker_id::text,true);
  ASSERT NOT EXISTS (SELECT response FROM app.business_quote_responses);
  BEGIN
    PERFORM app.business_respond_quote(org,draft,'decline');
    RAISE EXCEPTION 'Réponse par un réservant';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  ASSERT NOT EXISTS (SELECT amount_cents FROM app.business_visible_quote(org,draft));
  PERFORM set_config('app.user_id',outsider::text,true);
  ASSERT NOT EXISTS (SELECT amount_cents FROM app.business_visible_quote(org,draft));
  PERFORM set_config('app.user_id',admin_id::text,true);
  PERFORM app.admin_see_business_ops_request(org,draft);
  PERFORM app.admin_see_business_ops_request(org,draft);
  ASSERT (app.admin_business_ops_queue()->0->>'seen')::boolean;
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
