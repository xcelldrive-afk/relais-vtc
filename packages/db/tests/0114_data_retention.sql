-- Test : durées de conservation. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1140000-0000-4000-8000-00000000000a'; t0 timestamptz := now(); bk uuid; ids uuid[] := '{}'; cls uuid[] := '{}'; cl uuid; r record; n int; tok text; failed boolean; before_docs text;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-114-a', 'Fictif A', 'verified');
  -- 1 demande annulée · 2 course faite et facturée · 3 demande sans réponse, client avec une course récente · 4 course récente du même client
  FOR i IN 1..4 LOOP
    SELECT booking_id INTO bk FROM app.public_booking_request(jsonb_build_object('slug', 'fictif-114-a', 'clientName', 'Client Fictif ' || least(i, 3), 'phone', '+3360000114' || least(i, 3), 'email', 'client@example.test',
      'pickupLabel', '1 rue Fictive', 'pickupLon', -1.55, 'pickupLat', 47.21, 'dropoffLabel', 'Arrivée', 'dropoffLon', -1.61, 'dropoffLat', 47.15,
      'pickupAt', now() + interval '1 day' * i, 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 9000, 'durationS', 1800, 'message', 'Sonner au 2e')); ids := ids || bk;
    SELECT client_id INTO cl FROM app.bookings WHERE id = bk; cls := cls || cl;
  END LOOP;
  ASSERT cls[3] = cls[4] AND cls[1] <> cls[2], 'Clients du test';
  PERFORM set_config('app.user_id', a::text, true); PERFORM app.set_booking_status(ids[2], 'confirmed'); PERFORM app.set_booking_status(ids[1], 'cancelled');
  UPDATE app.bookings SET status = 'accepted', assigned_driver_id = a WHERE id = ids[2]; UPDATE app.bookings SET status = 'en_route' WHERE id = ids[2];
  UPDATE app.bookings SET status = 'arrived' WHERE id = ids[2]; UPDATE app.bookings SET status = 'on_board' WHERE id = ids[2]; UPDATE app.bookings SET status = 'completed' WHERE id = ids[2];
  SELECT string_agg(recipient_label, ',') INTO before_docs FROM app.documents WHERE booking_id = ids[2]; ASSERT before_docs LIKE '%Client Fictif 2%', format('Facture attendue : %s', before_docs);
  SELECT tracking_token INTO tok FROM app.bookings WHERE id = ids[1];

  -- Rien n'est assez ancien
  SELECT * INTO r FROM app.erase_old_data(t0 + interval '11 months'); ASSERT r.requests = 0 AND r.clients = 0, format('Trop tôt : %s', r);
  SELECT count(*) INTO n FROM app.audit_logs WHERE action = 'retention.erased' AND at >= t0; ASSERT n = 0, 'Journal inutile';

  -- Un an et une semaine : les deux demandes sans course, et la fiche du client qui n'a jamais roulé
  UPDATE app.bookings SET status = 'confirmed' WHERE id = ids[4];
  SELECT * INTO r FROM app.erase_old_data(t0 + interval '1 year 7 days'); ASSERT r.requests = 2 AND r.clients = 1, format('Un an : %s', r);
  SELECT * INTO r FROM app.bookings WHERE id = ids[1];
  ASSERT r.pickup_address = 'Adresse effacée' AND r.dropoff_address = 'Adresse effacée' AND r.pickup_point IS NULL AND r.client_message IS NULL AND r.tracking_token <> tok AND r.status = 'cancelled' AND r.price_version_id IS NOT NULL, 'Demande annulée';
  SELECT count(*) INTO n FROM app.booking_passengers WHERE booking_id IN (ids[1], ids[3]) AND full_name = 'Client effacé' AND phone IS NULL; ASSERT n = 2, 'Passagers';
  SELECT count(*) INTO n FROM app.notifications WHERE body LIKE '%Client Fictif 1%'; ASSERT n = 0, 'Alerte avec le nom';
  SELECT * INTO r FROM app.clients WHERE id = cls[1]; ASSERT r.full_name = 'Client effacé' AND r.phone IS NULL AND r.email IS NULL, 'Fiche du client sans course';
  SELECT count(*) INTO n FROM app.clients WHERE id IN (cls[2], cls[3]) AND phone IS NOT NULL; ASSERT n = 2, 'Clients avec une course gardés';
  SELECT * INTO r FROM app.bookings WHERE id = ids[4]; ASSERT r.pickup_address = '1 rue Fictive' AND r.client_message IS NOT NULL, 'Course confirmée gardée';
  SELECT * INTO r FROM app.erase_old_data(t0 + interval '1 year 7 days'); ASSERT r.requests = 0 AND r.clients = 0, 'Relance sans effet';

  -- Trois ans : les fiches partent, la facture et l'adresse facturée restent
  SELECT * INTO r FROM app.erase_old_data(t0 + interval '2 years 11 months'); ASSERT r.clients = 0, format('Avant trois ans : %s', r);
  SELECT * INTO r FROM app.erase_old_data(t0 + interval '3 years 7 days'); ASSERT r.clients = 2, format('Trois ans : %s', r);
  SELECT count(*) INTO n FROM app.clients WHERE owner_driver_id = a AND (full_name <> 'Client effacé' OR phone IS NOT NULL OR email IS NOT NULL); ASSERT n = 0, 'Fiches restantes';
  SELECT string_agg(recipient_label, ',') INTO tok FROM app.documents WHERE booking_id = ids[2]; ASSERT tok = before_docs, 'Facture modifiée';
  SELECT * INTO r FROM app.bookings WHERE id = ids[2]; ASSERT r.pickup_address = '1 rue Fictive' AND r.client_message IS NULL AND r.status = 'completed', 'Course facturée';
  SELECT * INTO r FROM app.bookings WHERE id = ids[4]; ASSERT r.pickup_address = 'Adresse effacée', 'Course jamais faite ni facturée';
  SELECT count(*) INTO n FROM app.audit_logs WHERE action = 'retention.erased' AND at >= t0; ASSERT n = 2, format('Journal : %s', n);
  SELECT count(*) INTO n FROM app.email_queue WHERE booking_id = ANY (ids) AND kind LIKE 'client%' AND created_at > t0 + interval '1 second'; ASSERT n = 0, 'Aucun e-mail';

  -- Un chauffeur ne peut pas lancer l'effacement
  SET LOCAL ROLE app_user; failed := false;
  BEGIN PERFORM app.erase_old_data(); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Ouvert au chauffeur';
  failed := false; BEGIN PERFORM app.erase_ride_traces(ids); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Traces ouvertes au chauffeur';
  RESET ROLE; RAISE EXCEPTION 'TESTS_OK';
END $test$;
