-- Test : règlement des courses. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1050000-0000-4000-8000-00000000000a'; b uuid := 'a1050000-0000-4000-8000-00000000000b'; adm uuid := 'a1050000-0000-4000-8000-00000000000d';
  bk uuid; sh uuid; r record; n int; msg text; d date := (now() AT TIME ZONE 'Europe/Paris')::date; led bigint;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver'), (b, 'B fictif', 'driver'), (adm, 'Admin fictif', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-105-a', 'Fictif A', 'verified'), (b, 'fictif-105-b', 'Fictif B', 'verified');
  SELECT booking_id INTO bk FROM app.public_booking_request(jsonb_build_object('slug', 'fictif-105-a', 'clientName', 'Client Fictif', 'phone', '+33600000105', 'email', 'client@example.test',
    'pickupLabel', 'Départ', 'pickupLon', -1.55, 'pickupLat', 47.21, 'dropoffLabel', 'Arrivée', 'dropoffLon', -1.61, 'dropoffLat', 47.15,
    'pickupAt', now() + interval '1 day', 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 9000, 'durationS', 1800));
  PERFORM set_config('app.user_id', a::text, true); PERFORM app.set_booking_status(bk, 'confirmed');
  SET LOCAL ROLE app_user; SELECT count(*) INTO n FROM app.my_ride_payment(bk); ASSERT n = 0, 'Question avant la fin';
  BEGIN PERFORM app.set_ride_payment(bk, 'carte', d); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Réglée avant la fin';
  RESET ROLE; INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at) VALUES (bk, a, b, 1000, now() + interval '1 hour') RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true); PERFORM app.accept_share(sh);
  ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET pickup_at = now() - interval '2 hours' WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  PERFORM app.set_booking_status(bk, 'en_route'); PERFORM app.set_booking_status(bk, 'arrived'); PERFORM app.set_booking_status(bk, 'on_board'); PERFORM app.set_booking_status(bk, 'completed');
  SELECT count(*) INTO led FROM app.ledger_entries;

  -- Le collègue qui a roulé ne voit ni le montant du client ni son règlement
  SET LOCAL ROLE app_user; SELECT count(*) INTO n FROM app.my_ride_payment(bk); ASSERT n = 0, 'Montant du client visible par le collègue';
  BEGIN PERFORM app.set_ride_payment(bk, 'carte', d); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Noté par le collègue';

  -- Sans réponse : à noter, jamais « impayée »
  PERFORM set_config('app.user_id', a::text, true);
  SELECT * INTO r FROM app.my_ride_payment(bk); ASSERT r.left_cents = 5000 AND NOT r.noted, format('Reste dû : %s', r);
  SELECT * INTO r FROM app.my_ride_payments(); ASSERT NOT r.noted AND r.client_name = 'Client Fictif', 'À noter';
  PERFORM app.set_ride_payment(bk, NULL, NULL); SELECT * INTO r FROM app.my_ride_payments(); ASSERT r.noted AND r.paid_on IS NULL, 'À encaisser';
  BEGIN PERFORM app.set_ride_payment(bk, 'carte', d + 1); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Date future';
  BEGIN PERFORM app.set_ride_payment(bk, 'carte', d - 3); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Avant la réservation';
  BEGIN PERFORM app.set_ride_payment(bk, 'troc', d); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Moyen inconnu';
  BEGIN PERFORM app.set_ride_payment(bk, 'carte', NULL); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Moyen sans date';
  PERFORM app.set_ride_payment(bk, 'especes', d); SELECT * INTO r FROM app.my_ride_payments(); ASSERT r.method = 'especes' AND r.paid_on = d, 'Réglée';
  SELECT count(*) INTO n FROM app.ride_payments WHERE booking_id = bk; ASSERT n = 1, 'Lecture du sien';
  BEGIN UPDATE app.ride_payments SET method = 'carte'; msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Écriture directe';
  PERFORM set_config('app.user_id', adm::text, true); SELECT count(*) INTO n FROM app.ride_payments; ASSERT n = 0, 'Administrateur';
  RESET ROLE; SELECT count(*) INTO n FROM app.ledger_entries; ASSERT n = led, 'Registre touché';

  -- Attente facturée comprise ; course facturée par un autre : hors circuit
  PERFORM set_config('app.user_id', a::text, true); ALTER TABLE app.bookings DISABLE TRIGGER USER;
  UPDATE app.bookings SET waiting_billed_cents = 1000 WHERE id = bk; SELECT * INTO r FROM app.my_ride_payment(bk); ASSERT r.left_cents = 6000, 'Attente oubliée';
  UPDATE app.bookings SET source = 'share' WHERE id = bk; SELECT count(*) INTO n FROM app.my_ride_payment(bk); ASSERT n = 0, 'Autre circuit'; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  ASSERT NOT has_function_privilege('app_user', 'app.ride_left_to_pay(app.bookings)', 'EXECUTE'), 'Fonction ouverte';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
