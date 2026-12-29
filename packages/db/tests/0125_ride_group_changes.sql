-- Test : changer l'heure et annuler un groupe entier. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1250000-0000-4000-8000-00000000000a'; z uuid := 'a1250000-0000-4000-8000-00000000000b'; cl uuid := gen_random_uuid(); g uuid := gen_random_uuid();
  o uuid[] := ARRAY[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()]; r uuid[] := ARRAY[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  ids uuid[]; i int; pv uuid; s uuid[]; x record; n int; msg text; at timestamptz := date_trunc('hour', now()) + interval '5 days';
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'Chauffeur A fictif', 'driver'), (z, 'Chauffeur Z fictif', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-125-a', 'Fictif A', 'verified'), (z, 'fictif-125-z', 'Fictif Z', 'verified');
  INSERT INTO app.vehicles (driver_id, make, model, plate, category, seats) VALUES (z, 'Fictif', 'Van', 'FZ-125-ZZ', 'van', 8);
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Groupe fictif'); ids := o || r;
  FOR i IN 1..6 LOOP
    INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, passengers, luggage, vehicle_category)
    VALUES (ids[i], a, cl, 'own', 'draft', CASE WHEN i > 3 THEN 'Hôtel' ELSE 'Aéroport' END, CASE WHEN i > 3 THEN 'Aéroport' ELSE 'Hôtel' END, at + CASE WHEN i > 3 THEN interval '2 days' ELSE interval '0' END, 7, 5, 'van');
    pv := gen_random_uuid(); INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, ids[i], 6000); UPDATE app.bookings SET price_version_id = pv WHERE id = ids[i];
    PERFORM app.set_booking_status(ids[i], 'confirmed');
  END LOOP;
  PERFORM app.link_ride_group(g, o, r); s := app.share_ride_group(o[1], 1000);
  PERFORM set_config('app.user_id', z::text, true); PERFORM app.accept_share(s[1]);
  BEGIN PERFORM app.move_ride_group(o[2], at + interval '1 hour'); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Heure changée par un collègue';
  BEGIN PERFORM app.cancel_ride_group(o[2], true); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Groupe annulé par un collègue';

  -- Une heure impossible ne change rien
  PERFORM set_config('app.user_id', a::text, true);
  BEGIN PERFORM app.move_ride_group(o[1], now() - interval '1 hour'); msg := 'fait'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Heure passée';
  BEGIN PERFORM app.move_ride_group(o[1], at + interval '3 days'); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0125' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Aller après le retour';
  BEGIN PERFORM app.move_ride_group(r[1], at - interval '1 hour'); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0125' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Retour avant l''aller';
  ASSERT (SELECT count(*) FROM app.bookings WHERE id = ANY (o) AND pickup_at = at) = 3, 'Heure changée malgré le refus';

  -- L'aller seulement : trois véhicules, la proposition ouverte est retirée, le collègue est prévenu
  SELECT * INTO x FROM app.move_ride_group(o[3], at + interval '90 minutes'); ASSERT x.moved = 3 AND x.withdrawn = 1, format('Aller déplacé : %s', x);
  ASSERT (SELECT count(*) FROM app.bookings WHERE id = ANY (o) AND pickup_at = at + interval '90 minutes') = 3 AND (SELECT count(*) FROM app.bookings WHERE id = ANY (r) AND pickup_at = at + interval '2 days') = 3, 'Le retour ne bouge pas';
  ASSERT (SELECT count(*) FROM app.price_versions WHERE booking_id = ANY (o) AND total_cents = 6000) = 3, 'Prix changé';
  RESET ROLE;
  ASSERT (SELECT count(*) FROM app.notifications WHERE recipient_id = z AND title = 'Heure modifiée') = 1, 'Collègue prévenu une fois';
  ASSERT (SELECT count(*) FROM app.shares WHERE booking_id = ANY (r) AND status = 'offered') = 2, 'Propositions du retour gardées';

  -- Un véhicule déjà parti ne bouge plus et n'est pas annulé
  PERFORM set_config('app.user_id', z::text, true); SET LOCAL ROLE app_user; PERFORM app.set_booking_status(o[2], 'en_route');
  PERFORM set_config('app.user_id', a::text, true); SELECT * INTO x FROM app.move_ride_group(o[1], at + interval '2 hours'); ASSERT x.moved = 2 AND x.withdrawn = 0, format('Véhicule parti déplacé : %s', x);
  n := app.cancel_ride_group(o[1], false); ASSERT n = 2, format('Aller annulé : %s', n);
  ASSERT (SELECT string_agg(status::text, ',' ORDER BY array_position(ids, id)) FROM app.bookings WHERE id = ANY (ids)) = 'cancelled,en_route,cancelled,confirmed,confirmed,confirmed', 'Aller seul annulé';
  -- L'aller annulé ne bloque plus l'heure du retour ; puis tout le groupe
  n := app.cancel_ride_group(o[1], true); ASSERT n = 3 AND (SELECT count(*) FROM app.bookings WHERE id = ANY (r) AND status = 'cancelled') = 3, format('Groupe annulé : %s', n);
  ASSERT app.cancel_ride_group(o[1], true) = 0, 'Double annulation'; SELECT * INTO x FROM app.move_ride_group(r[1], at + interval '3 days'); ASSERT x.moved = 0, 'Course annulée déplacée';
  RESET ROLE; ASSERT (SELECT count(*) FROM app.shares WHERE booking_id = ANY (ids) AND status = 'offered') = 0, 'Proposition encore ouverte';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
