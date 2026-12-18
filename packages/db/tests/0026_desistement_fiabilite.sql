DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  c uuid := '33333333-3333-3333-3333-333333333333';
  cl uuid := gen_random_uuid(); bk uuid; bk2 uuid; bk3 uuid; sh uuid; sh2 uuid; sh3 uuid; n int; failed boolean; r record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver'), (c, 'C (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES
    (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified'), (c, 'test-c', 'Société C', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Mme Fictive');
  -- Trois courses de A : dans 3 jours, dans 5 heures, dans 2 heures
  INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
  VALUES (a, cl, 'draft', 'Gare', 'Aéroport', now() + interval '3 days') RETURNING id INTO bk;
  INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
  VALUES (a, cl, 'draft', 'Hôtel', 'Gare', now() + interval '5 hours') RETURNING id INTO bk2;
  INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
  VALUES (a, cl, 'draft', 'Port', 'Gare', now() + interval '2 hours') RETURNING id INTO bk3;
  INSERT INTO app.price_versions (booking_id, total_cents, created_by) SELECT id, 5000, a FROM app.bookings WHERE id IN (bk, bk2, bk3);
  UPDATE app.bookings x SET price_version_id = (SELECT id FROM app.price_versions p WHERE p.booking_id = x.id), status = 'confirmed' WHERE id IN (bk, bk2, bk3);
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk, a, b, 1000) RETURNING id INTO sh;
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk2, a, b, 1000) RETURNING id INTO sh2;
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk3, a, b, 1000) RETURNING id INTO sh3;

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.accept_share(sh); PERFORM app.accept_share(sh2); PERFORM app.accept_share(sh3);

  -- 1. Seul le chauffeur qui a pris la course peut la rendre
  PERFORM set_config('app.user_id', c::text, true);
  failed := false;
  BEGIN PERFORM app.withdraw_share(bk, 'Panne'); EXCEPTION WHEN no_data_found THEN failed := true; END;
  ASSERT failed, 'C rend une course qu''il n''a pas prise';
  PERFORM set_config('app.user_id', a::text, true);
  failed := false;
  BEGIN PERFORM app.withdraw_share(bk, 'Panne'); EXCEPTION WHEN no_data_found THEN failed := true; END;
  ASSERT failed, 'Le détenteur « rend » sa propre course';

  -- 2. Motif de 200 caractères au plus
  PERFORM set_config('app.user_id', b::text, true);
  failed := false;
  BEGIN PERFORM app.withdraw_share(bk, repeat('x', 201)); EXCEPTION WHEN invalid_parameter_value THEN failed := true; END;
  ASSERT failed, 'Motif trop long accepté';

  -- 3. Désistement à 3 jours : course rendue au détenteur, pas tardif
  SELECT * INTO r FROM app.withdraw_share(bk, ' Panne de voiture ');
  ASSERT r.late = false, 'Désistement à 3 jours marqué tardif';
  -- 4. Désistement à 5 heures : tardif, notification urgente
  SELECT * INTO r FROM app.withdraw_share(bk2, NULL);
  ASSERT r.late = true, 'Désistement à 5 h non tardif';

  -- 5. Course en route : on ne la rend plus
  RESET ROLE;
  UPDATE app.bookings SET status = 'en_route' WHERE id = bk3;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  failed := false;
  BEGIN PERFORM app.withdraw_share(bk3, NULL); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Course en route rendue';
  RESET ROLE;

  SELECT * INTO r FROM app.bookings WHERE id = bk;
  ASSERT r.status = 'confirmed' AND r.assigned_driver_id IS NULL, format('Course non rendue : %s', r);
  SELECT * INTO r FROM app.shares WHERE id = sh;
  ASSERT r.status = 'cancelled' AND r.withdrawn_at IS NOT NULL AND r.withdraw_reason = 'Panne de voiture', format('Partage : %s', r);
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND title = 'Course rendue par Société B' AND body LIKE '%Panne de voiture%' AND link = '/espace/courses/' || bk;
  ASSERT n = 1, 'Notification au détenteur absente';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND title = 'Urgent : course rendue par Société B' AND link = '/espace/courses/' || bk2;
  ASSERT n = 1, 'Notification urgente absente';
  SELECT count(*) INTO n FROM app.audit_logs WHERE action = 'share.withdrawn' AND entity_id = sh2 AND (data->>'late')::boolean;
  ASSERT n = 1, 'Journal absent';
  -- La course peut être partagée à nouveau
  INSERT INTO app.shares (booking_id, from_driver_id, commission_bp) VALUES (bk, a, 1000);

  -- 6. Course faite par B pour A, arrivée 15 min après l'heure : un retard
  UPDATE app.bookings SET status = 'arrived' WHERE id = bk3;
  UPDATE app.booking_status_events SET at = (SELECT pickup_at FROM app.bookings WHERE id = bk3) + interval '15 minutes'
   WHERE booking_id = bk3 AND to_status = 'arrived';
  UPDATE app.bookings SET status = 'on_board' WHERE id = bk3;
  UPDATE app.bookings SET status = 'completed' WHERE id = bk3;

  -- 7. Fiabilité de B, visible d'un chauffeur vérifié : 3 prises, 1 faite, 2 rendues dont 1 tardive, 1 retard
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', c::text, true);
  SELECT * INTO r FROM app.driver_reliability(b);
  ASSERT r.taken = 3 AND r.completed = 1 AND r.withdrawn = 2 AND r.late_withdrawn = 1 AND r.late_arrivals = 1, format('Fiabilité : %s', r);
  SELECT * INTO r FROM app.driver_reliability(c);
  ASSERT r.taken = 0 AND r.completed = 0, 'Nouveau chauffeur';
  -- Un chauffeur non vérifié ne lit rien
  RESET ROLE;
  UPDATE app.drivers SET status = 'pending' WHERE id = c;
  SET LOCAL ROLE app_user;
  SELECT count(*) INTO n FROM app.driver_reliability(b); ASSERT n = 0, 'Fiabilité lue par un chauffeur non vérifié';
  RESET ROLE;

  -- 8. Collègues récents : un désistement n'en fait pas un collègue récent de plus
  SELECT count(*) INTO n FROM app.shares WHERE accepted_by = b AND status = 'accepted'; ASSERT n = 1, 'Partages acceptés restants';

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
