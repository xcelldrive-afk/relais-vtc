DO $test$
DECLARE
  owner_id uuid := '11111111-1111-1111-1111-111111111111';
  submit_id uuid := '9ee5df4f-2ac0-41fb-8a4c-9b444c0bbab3';
  h text := repeat('a',64);
  p jsonb;
  receipt record;
  retry record;
  denied boolean;
  n integer;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (owner_id, 'Chauffeur tests', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (owner_id, 'test-a', 'Société test', 'verified');
  p := jsonb_build_object('slug', 'test-a', 'pickupAt', (now() + interval '1 day')::text, 'phone', '+33600000001', 'clientName', 'Client fictif',
        'pickupLabel', 'Gare', 'pickupLon', -1.54, 'pickupLat', 47.21, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.6, 'dropoffLat', 47.15,
        'passengers', 1, 'luggage', 0, 'totalCents', 4000, 'distanceM', 12000, 'durationS', 1500);
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_booking_replay(submit_id, h)), 'Un nouveau formulaire ne doit pas avoir de reçu';
  SELECT * INTO STRICT receipt FROM app.public_booking_request_once(submit_id, h, p);
  SELECT * INTO STRICT retry FROM app.public_booking_request_once(submit_id, h, p);
  ASSERT receipt.reference = retry.reference AND receipt.tracking_token IS NOT DISTINCT FROM retry.tracking_token;
  SELECT count(*) INTO n FROM app.bookings WHERE owner_driver_id = owner_id;
  ASSERT n = 1, 'Une seconde course a été créée';
  SELECT * INTO STRICT retry FROM app.public_booking_replay(submit_id, h);
  ASSERT retry.reference = receipt.reference;
  denied := false;
  BEGIN PERFORM app.public_booking_request_once(submit_id, repeat('b',64), p); EXCEPTION WHEN SQLSTATE 'P4090' THEN denied := true; END;
  ASSERT denied, 'Le contenu modifié ne doit pas réafficher le reçu';
  SET LOCAL ROLE app_user;
  denied := false;
  BEGIN PERFORM app.public_booking_replay(submit_id, h); EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied, 'Un rôle de l’application ne doit pas pouvoir appeler la fonction';
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
