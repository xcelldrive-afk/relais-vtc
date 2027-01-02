-- Test : du devis entreprise à la course. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  adm uuid := '96000000-0000-4000-8000-00000000000a'; mgr uuid := '96000000-0000-4000-8000-00000000000b';
  boo uuid := '96000000-0000-4000-8000-00000000000c'; oth uuid := '96000000-0000-4000-8000-00000000000d'; drv uuid := '96000000-0000-4000-8000-00000000000e';
  rm uuid; rb uuid; ro uuid; org uuid; org2 uuid; cen uuid; d1 uuid; d2 uuid; v uuid; bk uuid; bk2 uuid; r record; n int;
  dep timestamp := (now() AT TIME ZONE 'Europe/Paris') + interval '2 days';
  geo jsonb := jsonb_build_object('pickupLabel', 'Gare de Nantes', 'pickupLon', -1.54, 'pickupLat', 47.21, 'dropoffLabel', 'Aéroport Nantes Atlantique', 'dropoffLon', -1.61, 'dropoffLat', 47.15, 'distanceM', 12000, 'durationS', 1500, 'luggage', 1);
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (adm, 'Admin fictif', 'admin'), (drv, 'Chauffeur fictif', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (adm, 'fictif-96-x', 'XCELL fictif', 'verified'), (drv, 'fictif-96-d', 'Chauffeur fictif', 'verified');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', mgr::text, true); rm := app.business_register_account();
  PERFORM set_config('app.user_id', boo::text, true); rb := app.business_register_account();
  PERFORM set_config('app.user_id', oth::text, true); ro := app.business_register_account();
  PERFORM set_config('app.user_id', adm::text, true);
  org := app.admin_create_business_org('Société fictive 96', rm); org2 := app.admin_create_business_org('Autre fictive 96', ro);
  PERFORM app.admin_set_business_member(org, rb, 'booker');
  PERFORM set_config('app.user_id', mgr::text, true); cen := app.business_create_cost_center(org, 'DIR', 'Direction');
  PERFORM set_config('app.user_id', boo::text, true); d1 := app.business_save_ride_draft(org, NULL, cen, dep, 'gare', 'aéroport', 2);
  PERFORM set_config('app.user_id', mgr::text, true); d2 := app.business_save_ride_draft(org, NULL, cen, dep + interval '1 day', 'gare', 'aéroport', 1);
  FOR r IN SELECT unnest(ARRAY[d1, d2]) AS id LOOP
    SELECT review_version INTO v FROM app.business_ride_drafts WHERE id = r.id; PERFORM app.business_transition_ride_draft(org, r.id, v, 'submit', NULL);
    SELECT review_version INTO v FROM app.business_ride_drafts WHERE id = r.id; PERFORM app.business_transition_ride_draft(org, r.id, v, 'approve', NULL);
    SELECT review_version INTO v FROM app.business_ride_drafts WHERE id = r.id; PERFORM app.business_send_to_ops(org, r.id, v);
  END LOOP;

  -- Pas de devis accepté : pas de course
  PERFORM set_config('app.user_id', adm::text, true);
  BEGIN PERFORM app.admin_book_business_ride(org, d1, geo); RAISE EXCEPTION 'Course sans accord'; EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
  FOR r IN SELECT unnest(ARRAY[d1, d2]) AS id LOOP
    PERFORM app.admin_save_business_quote(org, r.id, NULL, 4500, dep - interval '1 day');
    SELECT (x->'quote'->>'version')::uuid INTO v FROM jsonb_array_elements(app.admin_business_ops_queue()) x WHERE x->>'id' = r.id::text;
    PERFORM app.admin_publish_business_quote(org, r.id, v);
  END LOOP;
  BEGIN PERFORM app.admin_book_business_ride(org, d1, geo); RAISE EXCEPTION 'Course sans réponse'; EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
  PERFORM set_config('app.user_id', mgr::text, true); PERFORM app.business_respond_quote(org, d1, 'proceed'); PERFORM app.business_respond_quote(org, d2, 'proceed');
  BEGIN PERFORM app.admin_book_business_ride(org, d1, geo); RAISE EXCEPTION 'Référent a créé la course'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- Voyageur : obligatoire, posé par la société, jamais par une autre
  PERFORM set_config('app.user_id', adm::text, true);
  BEGIN PERFORM app.admin_book_business_ride(org, d1, geo); RAISE EXCEPTION 'Course sans voyageur'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM set_config('app.user_id', oth::text, true);
  BEGIN PERFORM app.business_set_traveller(org, d1, 'Intrus', NULL); RAISE EXCEPTION 'Voyageur intersociété'; EXCEPTION WHEN no_data_found THEN NULL; END;
  PERFORM set_config('app.user_id', boo::text, true);
  BEGIN PERFORM app.business_set_traveller(org, d2, 'Intrus', NULL); RAISE EXCEPTION 'Réservant sur le déplacement d''un autre'; EXCEPTION WHEN no_data_found THEN NULL; END;
  BEGIN PERFORM app.business_set_traveller(org, d1, 'Voyageur Fictif', '06'); RAISE EXCEPTION 'Téléphone illisible'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM app.business_set_traveller(org, d1, '  Voyageur Fictif ', '+33600000096');

  -- Course au prix du devis, une seule fois
  PERFORM set_config('app.user_id', adm::text, true);
  SELECT booking_id INTO bk FROM app.admin_book_business_ride(org, d1, geo);
  SELECT booking_id INTO bk2 FROM app.admin_book_business_ride(org, d1, geo); ASSERT bk = bk2, 'Course en double';
  RESET ROLE;
  SELECT b.status, b.source, b.owner_driver_id o, b.passengers, b.pickup_at, pv.total_cents, c.full_name, p.full_name traveller, p.phone INTO r
    FROM app.bookings b JOIN app.price_versions pv ON pv.id = b.price_version_id JOIN app.clients c ON c.id = b.client_id JOIN app.booking_passengers p ON p.booking_id = b.id WHERE b.id = bk;
  ASSERT r.status = 'confirmed' AND r.source = 'own' AND r.o = adm AND r.passengers = 2 AND r.total_cents = 4500 AND r.full_name = 'Société fictive 96' AND r.traveller = 'Voyageur Fictif' AND r.phone = '+33600000096', 'Course';
  ASSERT r.pickup_at = dep AT TIME ZONE 'Europe/Paris', 'Heure';
  SELECT count(*) INTO n FROM app.email_queue WHERE booking_id = bk; ASSERT n = 0, 'Aucun e-mail';
  SET LOCAL ROLE app_user;
  ASSERT (SELECT x->'booking'->>'status' FROM jsonb_array_elements(app.admin_business_ops_queue()) x WHERE x->>'id' = d1::text) = 'confirmed', 'File XCELL';

  -- Deuxième course : même fiche client
  PERFORM set_config('app.user_id', mgr::text, true); PERFORM app.business_set_traveller(org, d2, 'Autre Voyageur', NULL);
  PERFORM set_config('app.user_id', adm::text, true); SELECT booking_id INTO bk2 FROM app.admin_book_business_ride(org, d2, geo);
  RESET ROLE; ASSERT (SELECT count(DISTINCT client_id) FROM app.bookings WHERE id IN (bk, bk2)) = 1, 'Fiche client en double'; SET LOCAL ROLE app_user;

  -- Étanchéité : référent tout, réservant la sienne sans lien de prix, autre société rien
  PERFORM set_config('app.user_id', mgr::text, true);
  SELECT count(*), count(tracking_token) INTO r FROM app.business_ride_bookings(org); ASSERT r = ROW(2::bigint, 2::bigint), 'Référent';
  PERFORM set_config('app.user_id', boo::text, true);
  SELECT count(*), count(tracking_token) INTO r FROM app.business_ride_bookings(org); ASSERT r = ROW(1::bigint, 0::bigint), 'Réservant';
  PERFORM set_config('app.user_id', oth::text, true);
  SELECT count(*) INTO n FROM app.business_ride_bookings(org); ASSERT n = 0, 'Autre société';
  BEGIN PERFORM 1 FROM app.business_bookings; RAISE EXCEPTION 'Lecture directe'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;

  -- Voyageur changé après la création : la fiche du chauffeur suit, puis plus rien une fois la course commencée
  PERFORM set_config('app.user_id', boo::text, true); PERFORM app.business_set_traveller(org, d1, 'Remplaçant Fictif', NULL);
  RESET ROLE;
  ASSERT (SELECT full_name FROM app.booking_passengers WHERE booking_id = bk) = 'Remplaçant Fictif', 'Passager de la course';
  SELECT count(*) INTO n FROM app.notifications WHERE title = 'Voyageur modifié' AND recipient_id = adm; ASSERT n = 1, 'Alerte voyageur';
  ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET status = 'on_board' WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  SET LOCAL ROLE app_user;
  BEGIN PERFORM app.business_set_traveller(org, d1, 'Trop Tard', NULL); RAISE EXCEPTION 'Voyageur changé en route'; EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL; END;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
