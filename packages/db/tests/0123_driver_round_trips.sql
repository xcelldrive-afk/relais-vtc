-- Test : aller-retour créé par le chauffeur et devis unique. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1230000-0000-4000-8000-00000000000a'; z uuid := 'a1230000-0000-4000-8000-00000000000b'; cl uuid := gen_random_uuid(); cl2 uuid := gen_random_uuid();
  b1 uuid := gen_random_uuid(); b2 uuid := gen_random_uuid(); b3 uuid := gen_random_uuid(); b4 uuid := gen_random_uuid(); b5 uuid := gen_random_uuid(); ids uuid[]; i int; pv uuid; t text; t2 text; r record; q record; n int; msg text; at timestamptz := now() + interval '5 days';
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'Chauffeur A fictif', 'driver'), (z, 'Chauffeur Z fictif', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-123-a', 'Fictif A', 'verified'), (z, 'fictif-123-z', 'Fictif Z', 'verified');
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif'), (cl2, a, 'Autre fictif');
  ids := ARRAY[b1, b2, b3, b4, b5];
  FOR i IN 1..5 LOOP
    INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, passengers, luggage)
    VALUES (ids[i], a, CASE WHEN i = 5 THEN cl2 ELSE cl END, 'own', 'draft', CASE WHEN i % 2 = 1 THEN 'Gare' ELSE 'Aéroport' END, CASE WHEN i % 2 = 1 THEN 'Aéroport' ELSE 'Gare' END, at + i * interval '1 day', 2, 1);
    pv := gen_random_uuid(); INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, ids[i], 1000 * i); UPDATE app.bookings SET price_version_id = pv WHERE id = ids[i];
    PERFORM app.set_booking_status(ids[i], 'quoted');
  END LOOP;

  -- Relier : le bon ordre, le même client, une seule fois
  PERFORM app.link_round_trip(b1, b2); PERFORM app.link_round_trip(b1, b2); PERFORM app.link_round_trip(b3, b4);
  BEGIN PERFORM app.link_round_trip(b2, b1); msg := 'fait'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Retour avant l''aller';
  BEGIN PERFORM app.link_round_trip(b4, b5); msg := 'fait'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Deux clients';
  SELECT * INTO r FROM app.my_other_leg(b1); ASSERT r.id = b2 AND r.is_return AND r.total_cents = 2000 AND r.status = 'quoted', 'Retour vu de l''aller';
  SELECT * INTO r FROM app.my_other_leg(b2); ASSERT r.id = b1 AND NOT r.is_return, 'Aller vu du retour';
  SELECT count(*) INTO n FROM app.my_other_leg(b5); ASSERT n = 0, 'Course simple';
  SELECT c.token INTO t FROM app.create_quote(b1) c; SELECT c.token INTO t2 FROM app.create_quote(b2) c;
  BEGIN PERFORM app.quote_other_leg(t); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Devis lu hors serveur';
  BEGIN PERFORM app.accept_round_trip_quote(t, 3000); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Devis accepté hors serveur';

  -- Un autre chauffeur ne relie rien et ne voit rien
  PERFORM set_config('app.user_id', z::text, true);
  BEGIN PERFORM app.link_round_trip(b3, b4); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Courses d''un autre';
  SELECT count(*) INTO n FROM app.my_other_leg(b1); ASSERT n = 0, 'Trajet d''un autre visible';
  RESET ROLE; ASSERT (SELECT count(*) FROM app.round_trips) = 2, 'Deux paires';

  -- Un prix différent de celui affiché : rien n'est accepté
  SELECT * INTO r FROM app.quote_other_leg(t); ASSERT r.is_return AND r.total_cents = 2000 AND NOT r.accepted AND r.pickup_address = 'Aéroport', 'Autre trajet du devis';
  BEGIN PERFORM app.accept_round_trip_quote(t, 2999); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END;
  ASSERT msg = 'refus' AND (SELECT count(*) FROM app.bookings WHERE id IN (b1, b2) AND status = 'quoted') = 2, 'Prix changé';

  -- Une acceptation, deux courses confirmées, deux bons chacune ; l'autre lien ne sert plus
  SELECT * INTO q FROM app.accept_round_trip_quote(t, 3000); ASSERT q.booking_id = b1 AND q.reservation_number LIKE '%BR-%-00001', format('Bon de l''aller : %s', q);
  ASSERT (SELECT count(*) FROM app.bookings WHERE id IN (b1, b2) AND status = 'confirmed') = 2, 'Deux courses confirmées';
  ASSERT (SELECT count(*) FROM app.documents WHERE booking_id IN (b1, b2)) = 4, 'Quatre bons';
  ASSERT (SELECT count(*) FROM app.quotes WHERE booking_id IN (b1, b2) AND accepted_at IS NOT NULL) = 2, 'Deux devis acceptés';
  ASSERT (SELECT state FROM app.quote_public(t2)) = 'revoked', 'Second lien encore valable';
  SELECT * INTO r FROM app.quote_other_leg(t); ASSERT r.accepted AND r.reservation_number LIKE '%BR-%-00002', 'Retour accepté affiché';
  SELECT * INTO r FROM app.accept_round_trip_quote(t, 3000); ASSERT r.reservation_number = q.reservation_number AND (SELECT count(*) FROM app.documents WHERE booking_id IN (b1, b2)) = 4, 'Double clic';

  -- Retour annulé : le devis ne vaut plus que pour l'aller
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  SELECT c.token INTO t FROM app.create_quote(b3) c; PERFORM app.set_booking_status(b4, 'cancelled'); RESET ROLE;
  SELECT count(*) INTO n FROM app.quote_other_leg(t); ASSERT n = 0, 'Retour annulé encore proposé';
  BEGIN PERFORM app.accept_round_trip_quote(t, 7000); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Retour annulé accepté';
  PERFORM app.accept_quote(t); ASSERT (SELECT status FROM app.bookings WHERE id = b3) = 'confirmed', 'Aller seul';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
