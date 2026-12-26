-- Test : véhicule des courses. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1090000-0000-4000-8000-00000000000a'; b uuid := 'a1090000-0000-4000-8000-00000000000b'; adm uuid := 'a1090000-0000-4000-8000-00000000000d';
  v1 uuid; v2 uuid; v3 uuid; bk uuid; r record; n int; lbl text;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver'), (b, 'B fictif', 'driver'), (adm, 'Admin fictif', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status, city, listed) VALUES (a, 'fictif-109-a', 'Fictif A', 'verified', 'Nantes', true), (b, 'fictif-109-b', 'Fictif B', 'verified', 'Nantes', true);
  INSERT INTO app.driver_tariffs (driver_id, base_cents, per_km_cents, minimum_cents) VALUES (a, 500, 200, 2000);
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  PERFORM app.add_inventory_vehicle('Marque', 'Van', 'AA-109-AA', 'van', 8, 8); PERFORM app.add_inventory_vehicle('Marque', 'Berline', 'BB-109-BB', 'berline', 4, 2);
  SELECT id INTO v1 FROM app.vehicles WHERE plate = 'AA-109-AA'; SELECT id INTO v2 FROM app.vehicles WHERE plate = 'BB-109-BB';
  SELECT * INTO r FROM app.set_ride_vehicle(v1); ASSERT r.result = 'done' AND r.too_small = 0, 'Choix';
  SELECT * INTO r FROM app.set_ride_vehicle(v1); ASSERT r.result = 'same', 'Déjà choisi';
  PERFORM set_config('app.user_id', b::text, true);
  SELECT * INTO r FROM app.set_ride_vehicle(v1); ASSERT r.result = 'unavailable', 'Véhicule d''un collègue';
  INSERT INTO app.vehicles (driver_id, make, model, is_active) VALUES (b, 'Sans', 'Plaque', false) RETURNING id INTO v3;
  SELECT * INTO r FROM app.set_ride_vehicle(v3); ASSERT r.result = 'plate', 'Sans immatriculation';
  RESET ROLE;
  SELECT vehicle_label, seats INTO r FROM app.public_directory() WHERE slug = 'fictif-109-a'; ASSERT r.vehicle_label = 'Marque Van' AND r.seats = 8, format('Annuaire : %s', r);

  SELECT booking_id INTO bk FROM app.public_booking_request(jsonb_build_object('slug', 'fictif-109-a', 'clientName', 'Client Fictif', 'phone', '+33600000109', 'email', 'client@example.test',
    'pickupLabel', 'Départ', 'pickupLon', -1.55, 'pickupLat', 47.21, 'dropoffLabel', 'Arrivée', 'dropoffLon', -1.61, 'dropoffLat', 47.15,
    'pickupAt', now() + interval '1 day', 'passengers', 6, 'luggage', 1, 'totalCents', 5000, 'distanceM', 9000, 'durationS', 1800));
  PERFORM set_config('app.user_id', a::text, true); PERFORM app.set_booking_status(bk, 'confirmed');
  SET LOCAL ROLE app_user; SELECT * INTO r FROM app.set_ride_vehicle(v2); ASSERT r.result = 'done' AND r.too_small = 1, format('Course trop grande : %s', r);
  SELECT count(*) INTO n FROM app.vehicles WHERE is_active; ASSERT n = 1, 'Deux véhicules actifs';
  RESET ROLE; ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET status = 'en_route' WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  SET LOCAL ROLE app_user; SELECT * INTO r FROM app.set_ride_vehicle(v1); ASSERT r.result = 'busy', 'Changé en pleine course';
  RESET ROLE; SELECT v.model INTO lbl FROM app.vehicles v WHERE v.driver_id = a AND v.is_active; ASSERT lbl = 'Berline', 'Véhicule modifié malgré le refus';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = adm AND title = 'Véhicule à contrôler'; ASSERT n = 2, format('Alertes : %s', n);
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
