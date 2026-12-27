DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  p jsonb; r record; ch text; n int; failed boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified');
  p := jsonb_build_object('slug', 'test-a', 'pickupAt', (now() + interval '1 day')::text, 'phone', '+33600000001', 'clientName', 'Client fictif',
        'pickupLabel', 'Gare', 'pickupLon', -1.54, 'pickupLat', 47.21, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.6, 'dropoffLat', 47.15,
        'passengers', 1, 'luggage', 0, 'totalCents', 4000, 'distanceM', 12000, 'durationS', 1500);

  -- 1. Depuis le QR code
  SELECT * INTO r FROM app.public_booking_request(p || '{"channel":"qr"}');
  SELECT channel INTO ch FROM app.bookings WHERE id = r.booking_id; ASSERT ch = 'qr', format('QR : %s', ch);
  SELECT count(*) INTO n FROM app.audit_logs WHERE entity_id = r.booking_id AND data->>'channel' = 'qr'; ASSERT n = 1, 'Journal sans origine';
  -- 2. Depuis la page (sans origine, ou origine inconnue)
  SELECT * INTO r FROM app.public_booking_request(p);
  SELECT channel INTO ch FROM app.bookings WHERE id = r.booking_id; ASSERT ch = 'page', format('Page : %s', ch);
  SELECT * INTO r FROM app.public_booking_request(p || '{"channel":"pirate"}');
  SELECT channel INTO ch FROM app.bookings WHERE id = r.booking_id; ASSERT ch = 'page', format('Origine inconnue : %s', ch);

  -- 3. Le chauffeur ne change pas l'origine ; une valeur hors liste est refusée
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  failed := false;
  BEGIN UPDATE app.bookings SET channel = 'qr' WHERE id = r.booking_id; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Le chauffeur modifie l''origine';
  RESET ROLE;
  failed := false;
  BEGIN UPDATE app.bookings SET channel = 'facebook' WHERE id = r.booking_id; EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Origine hors liste acceptée';

  -- 4. Rattrapage : toute demande en ligne déjà reçue a une origine
  SELECT count(*) INTO n FROM app.bookings b WHERE b.channel IS NULL AND b.id IN (SELECT entity_id FROM app.audit_logs WHERE action = 'booking.requested');
  ASSERT n = 0, format('%s demandes en ligne sans origine', n);

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
