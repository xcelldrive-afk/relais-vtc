-- Test : retard annoncé (vol, train) ; l'attente avant « client absent » repart de la nouvelle arrivée.
-- Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '88000000-0000-4000-8000-00000000000a';  -- détenteur
  b uuid := '88000000-0000-4000-8000-00000000000b';  -- collègue qui roule
  x uuid := '88000000-0000-4000-8000-00000000000c';  -- autre chauffeur
  cl uuid := gen_random_uuid(); bk uuid := gen_random_uuid(); pv uuid := gen_random_uuid(); sh uuid;
  p timestamptz := now() + interval '2 hours'; r record; n int; msg text; tk text;
BEGIN
  INSERT INTO app.profiles (id, display_name) VALUES (a, 'A fictif'), (b, 'B fictif'), (x, 'X fictif');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-88-a', 'Fictif A', 'verified'), (b, 'fictif-88-b', 'Fictif B', 'verified'), (x, 'fictif-88-x', 'Fictif X', 'verified');
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, client_delay_until)
  VALUES (bk, a, cl, 'own', 'draft', 'Aéroport Nantes Atlantique', 'Arrivée fictive', p, p + interval '5 hours');
  SELECT count(*) INTO n FROM app.bookings WHERE id = bk AND client_delay_until IS NULL; ASSERT n = 1, 'Retard fixé à la création';
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, bk, 7000); UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
  BEGIN PERFORM app.report_client_delay(bk, p + interval '1 hour'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END;
  ASSERT msg = 'refus', 'Retard sur un brouillon';
  PERFORM app.set_booking_status(bk, 'confirmed');
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at) VALUES (bk, a, b, 1000, now() + interval '1 hour') RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true); PERFORM app.accept_share(sh);
  PERFORM app.set_booking_status(bk, 'en_route'); PERFORM app.set_booking_status(bk, 'arrived');
  RESET ROLE; SELECT tracking_token INTO tk FROM app.bookings WHERE id = bk; DELETE FROM app.notifications;

  -- 1. Le client annonce 1 h 30 de retard, course déjà démarrée : les deux chauffeurs sont prévenus
  PERFORM app.public_report_delay(tk, p + interval '90 minutes');
  SELECT count(*) INTO n FROM app.notifications WHERE title = 'Client en retard' AND recipient_id IN (a, b) AND body LIKE 'Arrivée annoncée%'; ASSERT n = 2, format('%s chauffeurs prévenus', n);
  ASSERT app.public_client_delay(tk) = p + interval '90 minutes', 'Retard non lu dans le suivi';
  SET LOCAL ROLE app_user;
  SELECT * INTO r FROM app.no_show_from(bk);
  ASSERT r.wait_min = 60 AND r.delay_until = p + interval '90 minutes' AND r.from_at = p + interval '150 minutes', format('Attente : %s', r);

  -- 2. Le chauffeur peut allonger, jamais raccourcir ce que le client a annoncé
  BEGIN PERFORM app.report_client_delay(bk, p + interval '30 minutes'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END;
  ASSERT msg = 'refus', 'Le chauffeur raccourcit le retard';
  PERFORM app.report_client_delay(bk, p + interval '2 hours');
  RESET ROLE;
  SELECT count(*) INTO n FROM app.notifications WHERE title = 'Client en retard' AND recipient_id = a; ASSERT n = 2, 'Détenteur non prévenu par son collègue';
  SELECT count(*) INTO n FROM app.notifications WHERE title = 'Client en retard' AND recipient_id = b; ASSERT n = 1, 'Le chauffeur s''est prévenu lui-même';

  -- 3. Limites : 6 h au plus, pas avant l'heure prévue, 3 annonces du client au plus, chauffeurs de la course seulement
  BEGIN PERFORM app.public_report_delay(tk, p + interval '7 hours'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Plus de 6 h acceptées';
  BEGIN PERFORM app.public_report_delay(tk, p - interval '1 minute'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Avance acceptée';
  PERFORM app.public_report_delay(tk, p + interval '1 hour'); PERFORM app.public_report_delay(tk, p + interval '3 hours');
  BEGIN PERFORM app.public_report_delay(tk, p + interval '4 hours'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0088' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Quatrième annonce acceptée';
  BEGIN PERFORM app.public_report_delay('inconnu', p + interval '1 hour'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Jeton inconnu accepté';
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', x::text, true);
  BEGIN PERFORM app.report_client_delay(bk, p + interval '4 hours'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Autre chauffeur accepté';
  BEGIN PERFORM app.public_report_delay(tk, p + interval '4 hours'); msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'app_user annonce par jeton';
  BEGIN PERFORM app.set_client_delay(bk, p + interval '4 hours', x, 'pirate'); msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'app_user écrit le retard';

  -- 4. « Client absent » suit le retard : heure prévue passée de 61 min, mais client annoncé il y a 10 min
  RESET ROLE; ALTER TABLE app.bookings DISABLE TRIGGER bookings_reschedule;
  UPDATE app.bookings SET pickup_at = now() - interval '61 minutes', client_delay_until = now() - interval '10 minutes' WHERE id = bk;
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', b::text, true);
  BEGIN PERFORM app.set_booking_status(bk, 'no_show'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0086' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Absent malgré le retard annoncé';
  RESET ROLE; UPDATE app.bookings SET client_delay_until = now() - interval '60 minutes' WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER bookings_reschedule;
  SET LOCAL ROLE app_user; PERFORM app.set_booking_status(bk, 'no_show');
  BEGIN PERFORM app.report_client_delay(bk, now() + interval '1 hour'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Retard sur une course close';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
