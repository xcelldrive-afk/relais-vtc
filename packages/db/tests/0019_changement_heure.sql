DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  cl uuid := gen_random_uuid(); bk uuid; bk2 uuid; sh uuid; n int; failed boolean; t text;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  FOR n IN 1..2 LOOP
    INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
    VALUES (a, cl, 'draft', 'Gare', 'Aéroport', '2027-03-10T08:00:00Z') RETURNING id INTO bk;
    INSERT INTO app.price_versions (booking_id, total_cents, created_by) VALUES (bk, 7000, a);
    UPDATE app.bookings SET price_version_id = (SELECT id FROM app.price_versions WHERE booking_id = bk), status = 'confirmed' WHERE id = bk;
    IF n = 1 THEN bk2 := bk; END IF;
  END LOOP;
  -- bk2 : partagée et acceptée par B ; bk : proposition ouverte
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk2, a, b, 1000) RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.accept_share(sh);
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk, a, b, 1000);

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  -- 1. Course acceptée : l'heure change, le collègue est prévenu, le prix ne bouge pas
  UPDATE app.bookings SET pickup_at = '2027-03-10T09:30:00Z' WHERE id = bk2;
  RESET ROLE;
  SELECT body INTO t FROM app.notifications WHERE recipient_id = b AND title = 'Heure modifiée';
  ASSERT t = 'Société A · course du 10/03 à 09:00 déplacée au 10/03 à 10:30', format('Notification : %s', t);
  SELECT count(*) INTO n FROM app.audit_logs WHERE action = 'booking.rescheduled' AND entity_id = bk2 AND actor_id = a; ASSERT n = 1, 'Journal absent';
  SELECT count(*) INTO n FROM app.bookings b2 JOIN app.price_versions pv ON pv.id = b2.price_version_id WHERE b2.id = bk2 AND pv.total_cents = 7000;
  ASSERT n = 1, 'Prix modifié';
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  -- 2. Proposition ouverte : refus
  failed := false;
  BEGIN UPDATE app.bookings SET pickup_at = '2027-03-10T09:30:00Z' WHERE id = bk; EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Heure changée pendant une proposition';
  -- 3. Heure passée : refus
  failed := false;
  BEGIN UPDATE app.bookings SET pickup_at = now() - interval '1 hour' WHERE id = bk2; EXCEPTION WHEN invalid_parameter_value THEN failed := true; END;
  ASSERT failed, 'Heure passée acceptée';
  -- 4. Le collègue ne change pas l'heure (seul le détenteur modifie la course)
  PERFORM set_config('app.user_id', b::text, true);
  UPDATE app.bookings SET pickup_at = '2027-03-11T09:30:00Z' WHERE id = bk2; GET DIAGNOSTICS n = ROW_COUNT;
  ASSERT n = 0, 'Le collègue a changé l''heure';
  -- 5. Course démarrée : refus
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.set_booking_status(bk2, 'en_route');
  PERFORM set_config('app.user_id', a::text, true);
  failed := false;
  BEGIN UPDATE app.bookings SET pickup_at = '2027-03-10T11:00:00Z' WHERE id = bk2; EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Heure changée sur une course démarrée';
  RESET ROLE;

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
