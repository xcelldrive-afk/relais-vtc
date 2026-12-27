-- Test : alertes des demandes entreprises. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  adm uuid := '98000000-0000-4000-8000-00000000000a'; mgr uuid := '98000000-0000-4000-8000-00000000000b'; rm uuid; org uuid; cen uuid; d1 uuid; d2 uuid; v uuid; n int; t text; r record;
  dep timestamp := (now() AT TIME ZONE 'Europe/Paris') + interval '2 days'; base int;
  geo jsonb := jsonb_build_object('pickupLabel', 'Gare', 'pickupLon', -1.54, 'pickupLat', 47.21, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.61, 'dropoffLat', 47.15);
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (adm, 'Admin fictif', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (adm, 'fictif-98-x', 'XCELL fictif', 'verified');
  DELETE FROM app.notifications; INSERT INTO app.push_subscriptions (driver_id, endpoint, p256dh, auth) VALUES (adm, 'https://push.example.test/98', repeat('a', 87), repeat('b', 22));
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', mgr::text, true); rm := app.business_register_account();
  BEGIN PERFORM app.admin_business_pending(); RAISE EXCEPTION 'Compteur ouvert'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id', adm::text, true); base := app.admin_business_pending(); org := app.admin_create_business_org('Société fictive 98', rm);
  PERFORM set_config('app.user_id', mgr::text, true); cen := app.business_create_cost_center(org, 'DIR', 'Direction');
  d1 := app.business_save_ride_draft(org, NULL, cen, dep, 'gare', 'aéroport', 1); d2 := app.business_save_ride_draft(org, NULL, cen, dep, 'gare', 'aéroport', 1);
  FOR r IN SELECT unnest(ARRAY[d1, d2]) AS id LOOP
    SELECT review_version INTO v FROM app.business_ride_drafts WHERE id = r.id; PERFORM app.business_transition_ride_draft(org, r.id, v, 'submit', NULL);
    SELECT review_version INTO v FROM app.business_ride_drafts WHERE id = r.id; PERFORM app.business_transition_ride_draft(org, r.id, v, 'approve', NULL);
    SELECT review_version INTO v FROM app.business_ride_drafts WHERE id = r.id; PERFORM app.business_send_to_ops(org, r.id, v); PERFORM app.business_send_to_ops(org, r.id, v);
  END LOOP;
  PERFORM set_config('app.user_id', adm::text, true); ASSERT app.admin_business_pending() = base + 2, 'À chiffrer';
  SELECT count(*), min(body) INTO n, t FROM app.notifications WHERE title = 'Entreprise : nouvelle demande' AND link = '/admin/demandes-entreprises'; ASSERT n = 2 AND t LIKE 'Société fictive 98%', 'Une alerte par demande';
  FOR r IN SELECT unnest(ARRAY[d1, d2]) AS id LOOP
    PERFORM app.admin_save_business_quote(org, r.id, NULL, 4000, dep - interval '1 day');
    SELECT (x->'quote'->>'version')::uuid INTO v FROM jsonb_array_elements(app.admin_business_ops_queue()) x WHERE x->>'id' = r.id::text; PERFORM app.admin_publish_business_quote(org, r.id, v);
  END LOOP;
  ASSERT app.admin_business_pending() = base, 'En attente de la société';
  PERFORM set_config('app.user_id', mgr::text, true); PERFORM app.business_respond_quote(org, d1, 'proceed'); PERFORM app.business_respond_quote(org, d2, 'decline');
  PERFORM app.business_set_traveller(org, d1, 'Voyageur Fictif', NULL); PERFORM app.business_set_traveller(org, d1, 'Autre Fictif', NULL); PERFORM app.business_set_traveller(org, d2, 'Sans suite', NULL);
  PERFORM set_config('app.user_id', adm::text, true); ASSERT app.admin_business_pending() = base + 1, 'Course à créer';
  SELECT string_agg(title, ',' ORDER BY id) INTO t FROM app.notifications WHERE title <> 'Entreprise : nouvelle demande';
  ASSERT t = 'Entreprise : devis accepté,Entreprise : devis décliné,Entreprise : voyageur indiqué', t;
  PERFORM app.admin_book_business_ride(org, d1, geo); ASSERT app.admin_business_pending() = base, 'Course créée';
  RESET ROLE; SELECT count(*) INTO n FROM app.claim_push_batch(50) WHERE title LIKE 'Entreprise : %'; ASSERT n = 5, format('Téléphone : %s', n);
  ASSERT NOT has_function_privilege('app_user', 'app.notify_admins_business(uuid,uuid,text)', 'EXECUTE'), 'Alerte forgée';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
