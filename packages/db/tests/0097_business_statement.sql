-- Test : relevé mensuel d'une société. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  adm uuid := '97000000-0000-4000-8000-00000000000a'; mgr uuid := '97000000-0000-4000-8000-00000000000b'; boo uuid := '97000000-0000-4000-8000-00000000000c'; oth uuid := '97000000-0000-4000-8000-00000000000d';
  rm uuid; rb uuid; ro uuid; org uuid; org2 uuid; cen uuid; ids uuid[]; bks uuid[] := '{}'; i int; v uuid; bk uuid; r record; n int;
  dep timestamp := date_trunc('month', now() AT TIME ZONE 'Europe/Paris') + interval '2 months' + interval '10 hours';
  geo jsonb := jsonb_build_object('pickupLabel', 'Gare', 'pickupLon', -1.54, 'pickupLat', 47.21, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.61, 'dropoffLat', 47.15, 'distanceM', 12000, 'durationS', 1500);
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (adm, 'Admin fictif', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (adm, 'fictif-97-x', 'XCELL fictif', 'verified');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', mgr::text, true); rm := app.business_register_account();
  PERFORM set_config('app.user_id', boo::text, true); rb := app.business_register_account();
  PERFORM set_config('app.user_id', oth::text, true); ro := app.business_register_account();
  PERFORM set_config('app.user_id', adm::text, true);
  org := app.admin_create_business_org('Société fictive 97', rm); org2 := app.admin_create_business_org('Autre fictive 97', ro); PERFORM app.admin_set_business_member(org, rb, 'booker');
  PERFORM set_config('app.user_id', mgr::text, true); cen := app.business_create_cost_center(org, 'DIR', 'Direction');
  -- 1 : faite ; 2 : client absent ; 3 : pas encore faite ; 4 : faite le mois d'après
  FOR i IN 1..4 LOOP
    ids[i] := app.business_save_ride_draft(org, NULL, cen, dep + CASE WHEN i = 4 THEN interval '1 month' ELSE i * interval '1 hour' END, 'gare', 'aéroport', 1);
    SELECT review_version INTO v FROM app.business_ride_drafts WHERE id = ids[i]; PERFORM app.business_transition_ride_draft(org, ids[i], v, 'submit', NULL);
    SELECT review_version INTO v FROM app.business_ride_drafts WHERE id = ids[i]; PERFORM app.business_transition_ride_draft(org, ids[i], v, 'approve', NULL);
    SELECT review_version INTO v FROM app.business_ride_drafts WHERE id = ids[i]; PERFORM app.business_send_to_ops(org, ids[i], v); PERFORM app.business_set_traveller(org, ids[i], 'Voyageur ' || i, NULL);
    PERFORM set_config('app.user_id', adm::text, true); PERFORM app.admin_save_business_quote(org, ids[i], NULL, 4000, dep - interval '1 day');
    SELECT (x->'quote'->>'version')::uuid INTO v FROM jsonb_array_elements(app.admin_business_ops_queue()) x WHERE x->>'id' = ids[i]::text; PERFORM app.admin_publish_business_quote(org, ids[i], v);
    PERFORM set_config('app.user_id', mgr::text, true); PERFORM app.business_respond_quote(org, ids[i], 'proceed');
    PERFORM set_config('app.user_id', adm::text, true); SELECT booking_id INTO bk FROM app.admin_book_business_ride(org, ids[i], geo); bks[i] := bk;
    PERFORM set_config('app.user_id', mgr::text, true);
  END LOOP;
  SELECT count(*) INTO n FROM app.business_month_statement(org, dep::date); ASSERT n = 0, 'Course pas faite sur le relevé';
  RESET ROLE;
  ALTER TABLE app.bookings DISABLE TRIGGER USER;
  UPDATE app.bookings SET status = 'completed' WHERE id IN (bks[1], bks[4]); UPDATE app.bookings SET status = 'no_show' WHERE id = bks[2];
  ALTER TABLE app.bookings ENABLE TRIGGER USER;
  SET LOCAL ROLE app_user;
  SELECT count(*) n, sum(due_cents) s, min(center_code) c, string_agg(traveller, ',' ORDER BY pickup_at) t INTO r FROM app.business_month_statement(org, dep::date);
  ASSERT r.n = 2 AND r.s = 7000 AND r.c = 'DIR' AND r.t = 'Voyageur 1,Voyageur 2', format('Relevé : %s', r);
  SELECT count(*) INTO n FROM app.business_month_statement(org, (dep + interval '1 month')::date); ASSERT n = 1, 'Mois suivant';
  PERFORM set_config('app.user_id', boo::text, true); SELECT count(*) INTO n FROM app.business_month_statement(org, dep::date); ASSERT n = 0, 'Réservant voit les prix';
  PERFORM set_config('app.user_id', oth::text, true); SELECT count(*) INTO n FROM app.business_month_statement(org, dep::date); ASSERT n = 0, 'Autre société';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
