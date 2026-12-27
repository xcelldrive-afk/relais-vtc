-- Test : un chauffeur crée une course pour son client, comme l'appli (données fictives).
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  a  uuid := '11111111-1111-1111-1111-111111111111';  -- chauffeur A
  b  uuid := '22222222-2222-2222-2222-222222222222';  -- chauffeur B
  cl uuid := gen_random_uuid(); clb uuid := gen_random_uuid();
  bk uuid := gen_random_uuid(); bk2 uuid := gen_random_uuid(); pv uuid := gen_random_uuid();
  n int; failed boolean; st app.booking_status; ref text;
BEGIN
  INSERT INTO app.profiles (id, display_name) VALUES (a, 'Chauffeur A (test)'), (b, 'Chauffeur B (test)');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Test A', 'verified'), (b, 'test-b', 'Test B', 'verified');

  SET LOCAL ROLE app_user;

  -- B a son propre client
  PERFORM set_config('app.user_id', b::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (clb, b, 'Client de B (test)');

  -- 1. A crée client, course, passager, option, prix, puis confirme (même ordre que l'appli)
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name, phone) VALUES (cl, a, 'Client fictif', '+33600000000');
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, pickup_point, dropoff_address, dropoff_point,
                            pickup_at, passengers, luggage, vehicle_category, driver_notes)
  VALUES (bk, a, cl, 'own', 'draft', 'Gare de Nantes', 'SRID=4326;POINT(-1.5426 47.2175)'::geography,
          'Aéroport Nantes Atlantique', 'SRID=4326;POINT(-1.6078 47.1532)'::geography, now() + interval '2 days', 2, 3, 'berline', NULL);
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bk, 'Client fictif', '+33600000000');
  INSERT INTO app.booking_options (booking_id, kind, quantity) VALUES (bk, 'child_seat', 1);
  INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown)
  VALUES (pv, bk, 5800, 25000, 1800, '{"lines":[]}'::jsonb);
  UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
  SELECT reference INTO ref FROM app.set_booking_status(bk, 'confirmed'::app.booking_status);
  SELECT status INTO st FROM app.bookings WHERE id = bk;
  ASSERT st = 'confirmed', 'La course n''est pas confirmée';
  ASSERT ref LIKE 'RV-%', 'Référence absente';
  SELECT count(*) INTO n FROM app.booking_passenger(bk); ASSERT n = 1, 'A ne lit pas son passager';

  -- 2. A ne peut pas rattacher une course au client de B
  failed := false;
  BEGIN
    INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at)
    VALUES (bk2, a, clb, 'own', 'draft', 'X', 'Y', now() + interval '1 day');
  EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'A a pu rattacher une course au client de B';
  failed := false;
  BEGIN UPDATE app.bookings SET client_id = clb WHERE id = bk; EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'A a pu changer le client de sa course pour celui de B';

  -- 3. B ne voit ni la course ni le client de A
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.bookings WHERE id = bk; ASSERT n = 0, 'B voit la course de A';
  SELECT count(*) INTO n FROM app.clients WHERE id = cl; ASSERT n = 0, 'B voit le client de A';
  SELECT count(*) INTO n FROM app.price_versions WHERE booking_id = bk; ASSERT n = 0, 'B voit le prix de A';

  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END
$test$;
