-- Test : fiche unique du véhicule. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1100000-0000-4000-8000-00000000000a'; b uuid := 'a1100000-0000-4000-8000-00000000000b'; adm uuid := 'a1100000-0000-4000-8000-00000000000d';
  v1 uuid; v2 uuid; bk uuid; r text; n int; x record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver'), (b, 'B fictif', 'driver'), (adm, 'Admin fictif', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status, city, listed) VALUES (a, 'fictif-110-a', 'Fictif A', 'verified', 'Nantes', true), (b, 'fictif-110-b', 'Fictif B', 'verified', 'Nantes', true);
  INSERT INTO app.driver_tariffs (driver_id, base_cents, per_km_cents, minimum_cents) VALUES (a, 500, 200, 2000);
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.vehicles (driver_id, make, model) VALUES (a, 'Marque', 'Van') RETURNING id INTO v1;
  PERFORM app.add_inventory_vehicle('Marque', 'Berline', 'BB-110-BB', 'berline', 4, 2); SELECT id INTO v2 FROM app.vehicles WHERE plate = 'BB-110-BB';
  RESET ROLE; SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = adm AND title = 'Véhicule à contrôler'; ASSERT n = 1, format('Ajout actif seulement : %s', n);
  SET LOCAL ROLE app_user;
  r := app.save_vehicle_card(v1, ' Marque ', 'Van', 'aa 110 aa', 'van', 8, NULL); ASSERT r = 'renamed', r;
  SELECT plate, category::text AS c, seats INTO x FROM app.vehicles WHERE id = v1; ASSERT x.plate = 'AA-110-AA' AND x.c = 'van' AND x.seats = 8, format('Fiche : %s', x);
  r := app.save_vehicle_card(v1, 'Marque', 'Van', 'AA-110-AA', 'van', 8, NULL); ASSERT r = 'same', r;
  r := app.save_vehicle_card(v1, 'Marque', 'Van', 'AA-110-AA', 'van', 7, 6); ASSERT r = 'saved', r;
  r := app.save_vehicle_card(v1, 'Marque', 'Van', 'BB110BB', 'van', 7, 6); ASSERT r = 'duplicate', r;
  BEGIN PERFORM app.save_vehicle_card(v1, 'Marque', 'Van', '', 'van', 7, 6); RAISE EXCEPTION 'Plaque vide acceptée'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  BEGIN PERFORM app.save_vehicle_card(v1, 'Marque', 'Van', 'AA-110-AA', 'van', 9, 6); RAISE EXCEPTION 'Neuf places acceptées'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM set_config('app.user_id', b::text, true); r := app.save_vehicle_card(v1, 'Volé', 'Van', 'ZZ-110-ZZ', 'van', 7, 6); ASSERT r = 'unavailable', r;
  PERFORM set_config('app.user_id', a::text, true);
  RESET ROLE; SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = adm AND title = 'Véhicule à contrôler'; ASSERT n = 2, format('Changement d''identité seulement : %s', n);
  SELECT booking_id INTO bk FROM app.public_booking_request(jsonb_build_object('slug', 'fictif-110-a', 'clientName', 'Client Fictif', 'phone', '+33600000110', 'email', 'client@example.test',
    'pickupLabel', 'Départ', 'pickupLon', -1.55, 'pickupLat', 47.21, 'dropoffLabel', 'Arrivée', 'dropoffLon', -1.61, 'dropoffLat', 47.15,
    'pickupAt', now() + interval '1 day', 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 9000, 'durationS', 1800));
  PERFORM app.set_booking_status(bk, 'confirmed'); ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET status = 'on_board' WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  SET LOCAL ROLE app_user;
  r := app.save_vehicle_card(v1, 'Marque', 'Van', 'CC-110-CC', 'van', 7, 6); ASSERT r = 'busy', 'Plaque changée en pleine course';
  r := app.save_vehicle_card(v1, 'Marque', 'Van', 'AA-110-AA', 'van', 7, 5); ASSERT r = 'saved', 'Bagages refusés en pleine course';
  r := app.save_vehicle_card(v2, 'Marque', 'Berline', 'DD-110-DD', 'berline', 4, 2); ASSERT r = 'renamed', 'Véhicule en réserve bloqué';
  RESET ROLE; ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET status = 'completed' WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER USER; SET LOCAL ROLE app_user;
  SELECT result INTO r FROM app.set_ride_vehicle(v2); ASSERT r = 'done', r;
  RESET ROLE; SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = adm AND title = 'Véhicule à contrôler'; ASSERT n = 3, format('Une seule alerte par choix : %s', n);
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
