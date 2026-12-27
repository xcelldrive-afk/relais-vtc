-- Test : relevé mensuel d'un client. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1130000-0000-4000-8000-00000000000a'; b uuid := 'a1130000-0000-4000-8000-00000000000b';
  bk uuid; ids uuid[] := '{}'; cl uuid; r record; n int; m date := date_trunc('month', now() AT TIME ZONE 'Europe/Paris')::date; d date := (now() AT TIME ZONE 'Europe/Paris')::date;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver'), (b, 'B fictif', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-113-a', 'Fictif A', 'verified'), (b, 'fictif-113-b', 'Fictif B', 'verified');
  FOR i IN 1..3 LOOP
    SELECT booking_id INTO bk FROM app.public_booking_request(jsonb_build_object('slug', 'fictif-113-a', 'clientName', 'Client Fictif', 'phone', '+33600000113', 'email', 'client@example.test',
      'pickupLabel', 'Départ', 'pickupLon', -1.55, 'pickupLat', 47.21, 'dropoffLabel', 'Arrivée', 'dropoffLon', -1.61, 'dropoffLat', 47.15,
      'pickupAt', now() + interval '1 day' * i, 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 9000, 'durationS', 1800)); ids := ids || bk;
  END LOOP;
  SELECT client_id INTO cl FROM app.bookings WHERE id = ids[1]; SELECT count(DISTINCT client_id) INTO n FROM app.bookings WHERE id = ANY (ids); ASSERT n = 1, 'Même client attendu';
  PERFORM set_config('app.user_id', a::text, true); PERFORM app.set_booking_status(ids[1], 'confirmed'); PERFORM app.set_booking_status(ids[2], 'confirmed');
  ALTER TABLE app.bookings DISABLE TRIGGER USER;
  UPDATE app.bookings SET status = 'completed', pickup_at = now() - interval '1 minute' WHERE id = ids[1];
  UPDATE app.bookings SET status = 'completed', pickup_at = (m::timestamp - interval '1 minute') AT TIME ZONE 'Europe/Paris' WHERE id = ids[2];
  ALTER TABLE app.bookings ENABLE TRIGGER USER;
  SET LOCAL ROLE app_user;
  SELECT count(*) INTO n FROM app.my_client_statement(cl, d); ASSERT n = 1, format('Mois en heure de Paris, courses faites seulement : %s', n);
  SELECT * INTO r FROM app.my_client_statement(cl, d); ASSERT r.booking_id = ids[1] AND r.due_cents = 5000 AND r.left_cents = 5000 AND NOT r.noted AND r.paid_on IS NULL, format('À noter : %s', r);
  SELECT count(*) INTO n FROM app.my_client_statement(cl, (m - 1)); ASSERT n = 1, 'Mois précédent';
  PERFORM app.set_ride_payment(ids[1], 'virement', d);
  SELECT * INTO r FROM app.my_client_statement(cl, d); ASSERT r.left_cents = 0 AND r.method = 'virement' AND r.paid_on = d, format('Réglée : %s', r);
  PERFORM set_config('app.user_id', b::text, true); SELECT count(*) INTO n FROM app.my_client_statement(cl, d); ASSERT n = 0, 'Client d''un collègue';
  RESET ROLE; RAISE EXCEPTION 'TESTS_OK';
END $test$;
