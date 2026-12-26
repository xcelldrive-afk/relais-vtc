-- Données fictives ; TESTS_OK annule tout.
DO $test$
DECLARE a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); r uuid := gen_random_uuid(); c uuid := gen_random_uuid(); pv uuid; tok text; refused boolean; x record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'Chauffeur A', 'driver'), (b, 'Chauffeur B', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'pos-a-' || substr(a::text,1,8), 'Fictive A', 'verified'), (b, 'pos-b-' || substr(b::text,1,8), 'Fictive B', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (c, a, 'Client fictif');
  INSERT INTO app.bookings (id, owner_driver_id, client_id, reference, source, pickup_at, pickup_address, dropoff_address, status)
  VALUES (r, a, c, 'RV-2612-990080', 'own', now() + interval '2 hours', 'Gare fictive', 'Aéroport fictif', 'draft') RETURNING tracking_token INTO tok;
  INSERT INTO app.price_versions (booking_id, total_cents, created_by) VALUES (r, 7000, a) RETURNING id INTO pv;
  UPDATE app.bookings SET price_version_id = pv, status = 'confirmed' WHERE id = r;
  PERFORM set_config('app.user_id', a::text, true);
  SET LOCAL ROLE app_user;
  PERFORM app.set_booking_status(r, 'accepted');
  ASSERT app.ride_position_set(r, 47.2, -1.5) = false, 'Position acceptée avant le départ';
  PERFORM app.set_booking_status(r, 'en_route');
  ASSERT app.ride_position_set(r, 47.2, -1.5), 'Position refusée pendant la course';
  ASSERT app.ride_position_set(r, 47.21, -1.51), 'Mise à jour refusée';
  refused := false;
  BEGIN PERFORM 1 FROM app.ride_positions; EXCEPTION WHEN insufficient_privilege THEN refused := true; END;
  ASSERT refused, 'Lecture directe des positions possible';
  refused := false;
  BEGIN PERFORM 1 FROM app.public_ride_live(tok); EXCEPTION WHEN insufficient_privilege THEN refused := true; END;
  ASSERT refused, 'Lecture par jeton ouverte aux chauffeurs';
  PERFORM set_config('app.user_id', b::text, true);
  ASSERT app.ride_position_set(r, 0, 0) = false, 'Un autre chauffeur écrit la position';
  PERFORM app.ride_position_stop(r);
  RESET ROLE;
  SELECT * INTO x FROM app.public_ride_live(tok);
  ASSERT x.lat = 47.21 AND x.lon = -1.51, 'Position absente du suivi ou effacée par un autre';
  UPDATE app.ride_positions SET recorded_at = now() - interval '6 minutes';
  SELECT * INTO x FROM app.public_ride_live(tok);
  ASSERT x.lat IS NULL AND x.status = 'en_route', 'Position trop ancienne montrée';
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_ride_live('jeton-inconnu')), 'Jeton inconnu accepté';
  PERFORM set_config('app.user_id', a::text, true);
  SET LOCAL ROLE app_user;
  PERFORM app.set_booking_status(r, 'arrived');
  PERFORM app.set_booking_status(r, 'no_show');
  ASSERT app.ride_position_set(r, 47.2, -1.5) = false, 'Position acceptée après la course';
  RESET ROLE;
  ASSERT NOT EXISTS (SELECT 1 FROM app.ride_positions WHERE booking_id = r), 'Position gardée après la course';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
