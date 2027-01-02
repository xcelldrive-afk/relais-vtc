-- Test : compteurs d'acquisition. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  adm uuid := 'a1160000-0000-4000-8000-00000000000a'; d uuid := 'a1160000-0000-4000-8000-00000000000b'; bk uuid; ref text; r record; failed boolean; n int;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (adm, 'Admin fictif', 'admin'), (d, 'Chauffeur fictif', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (d, 'fictif-116', 'Fictif 116', 'verified');
  DELETE FROM app.visit_days; DELETE FROM app.booking_visits;
  PERFORM set_config('app.user_id', d::text, true); SET LOCAL ROLE app_user;
  failed := false; BEGIN PERFORM app.count_visit('google', '/'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Compteur hors serveur';
  failed := false; BEGIN PERFORM app.note_booking_visit('x', 'google', '/'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Note hors serveur';
  failed := false; BEGIN PERFORM app.admin_acquisition(28); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Chauffeur lit les totaux';
  failed := false; BEGIN PERFORM 1 FROM app.booking_visits; EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Table lisible';
  failed := false; BEGIN PERFORM 1 FROM app.visit_days; EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Compteurs lisibles';
  RESET ROLE;
  PERFORM app.count_visit('google', '/chauffeurs/nantes'); PERFORM app.count_visit('google', '/chauffeurs/nantes'); PERFORM app.count_visit('chatgpt', '/guides/taxi-ou-vtc');
  SELECT arrivals INTO n FROM app.visit_days WHERE source = 'google'; ASSERT n = 2, 'Addition du jour';
  failed := false; BEGIN PERFORM app.count_visit('jean@example.test', '/'); EXCEPTION WHEN invalid_parameter_value THEN failed := true; END; ASSERT failed, 'Source libre acceptée';
  failed := false; BEGIN PERFORM app.count_visit('google', '/reserver?nom=Jean'); EXCEPTION WHEN invalid_parameter_value THEN failed := true; END; ASSERT failed, 'Adresse complète acceptée';
  INSERT INTO app.visit_days (day, source, page, arrivals) SELECT (now() AT TIME ZONE 'Europe/Paris')::date, 'direct', '/p-' || i, 1 FROM generate_series(1, 398) i;
  PERFORM app.count_visit('bing', '/de-trop'); SELECT count(*) INTO n FROM app.visit_days WHERE page = '/de-trop'; ASSERT n = 0, 'Plafond du jour';
  PERFORM app.count_visit('google', '/chauffeurs/nantes'); SELECT arrivals INTO n FROM app.visit_days WHERE source = 'google'; ASSERT n = 3, 'Une ligne connue continue de compter';
  SELECT q.booking_id, q.reference INTO bk, ref FROM app.public_booking_request(jsonb_build_object('slug', 'fictif-116', 'clientName', 'Client Fictif', 'phone', '+33600000116', 'email', 'client@example.test',
    'pickupLabel', 'Départ', 'pickupLon', -1.55, 'pickupLat', 47.21, 'dropoffLabel', 'Arrivée', 'dropoffLon', -1.61, 'dropoffLat', 47.15,
    'pickupAt', now() + interval '1 day', 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 9000, 'durationS', 1800)) q;
  PERFORM app.note_booking_visit(ref, 'google', '/chauffeurs/nantes'); PERFORM app.note_booking_visit(ref, 'direct', '/'); PERFORM app.note_booking_visit('INCONNUE', 'google', '/');
  SELECT count(*) INTO n FROM app.booking_visits WHERE source = 'google'; ASSERT n = 1, 'Première note gardée';
  PERFORM set_config('app.user_id', adm::text, true); SET LOCAL ROLE app_user;
  SELECT * INTO r FROM app.admin_acquisition(28) WHERE source = 'google'; ASSERT r.arrivals = 3 AND r.requests = 1 AND r.confirmed = 0, format('Totaux : %s', r);
  failed := false; BEGIN PERFORM app.admin_acquisition(0); EXCEPTION WHEN invalid_parameter_value THEN failed := true; END; ASSERT failed, 'Période nulle';
  RESET ROLE;
  failed := false; BEGIN UPDATE app.drivers SET slug = 'guides' WHERE id = d; EXCEPTION WHEN check_violation THEN failed := true; END; ASSERT failed, 'Adresse du site prise par un chauffeur';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
