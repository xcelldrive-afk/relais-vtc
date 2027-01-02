-- Test : alertes d'une réservation en ligne (téléphone du chauffeur, e-mails du chauffeur et du client).
-- Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '92000000-0000-4000-8000-00000000000a'; cl uuid := gen_random_uuid(); muet uuid := gen_random_uuid(); bk uuid; b2 uuid; b3 uuid; pv uuid := gen_random_uuid();
  r record; n int; msg text; k text;
BEGIN
  DELETE FROM app.email_queue;
  INSERT INTO app.profiles (id, display_name, email) VALUES (a, 'A fictif', 'chauffeur@example.test');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-92-a', 'Fictif A', 'verified');
  INSERT INTO app.push_subscriptions (driver_id, endpoint, p256dh, auth) VALUES (a, 'https://fcm.googleapis.com/fictif', repeat('c', 87), repeat('a', 22));
  INSERT INTO app.clients (id, owner_driver_id, full_name, email) VALUES (cl, a, 'Client fictif', 'client@example.test'), (muet, a, 'Sans adresse', NULL);

  -- Course saisie par le chauffeur : aucun e-mail automatique
  INSERT INTO app.bookings (owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at) VALUES (a, cl, 'own', 'draft', 'D', 'A', now() + interval '3 hours');
  SELECT count(*) INTO n FROM app.email_queue; ASSERT n = 0, 'E-mail pour une course saisie à la main';

  -- Demande en ligne
  INSERT INTO app.bookings (owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, channel)
  VALUES (a, cl, 'own', 'draft', 'Départ secret', 'Arrivée secrète', now() + interval '5 hours', 'page') RETURNING id INTO bk;
  FOR r IN SELECT * FROM app.claim_email_batch() LOOP
    IF r.kind = 'driver_request' THEN
      ASSERT r.to_email = 'chauffeur@example.test' AND r.pickup_address IS NULL AND r.dropoff_address IS NULL, format('E-mail chauffeur : %s', r);
    ELSE
      ASSERT r.kind = 'client_received' AND r.to_email = 'client@example.test' AND r.pickup_address = 'Départ secret' AND r.tracking_token IS NOT NULL, format('E-mail client : %s', r);
    END IF;
  END LOOP;
  SELECT count(*) INTO n FROM app.email_queue WHERE attempts = 1; ASSERT n = 2, 'Deux messages attendus';
  SELECT count(*) INTO n FROM app.claim_email_batch(); ASSERT n = 0, 'Message rendu deux fois';
  -- Un échec est repris après 5 minutes, trois essais au plus
  UPDATE app.email_queue SET claimed_at = now() - interval '6 minutes';
  SELECT count(*) INTO n FROM app.claim_email_batch(); ASSERT n = 2, 'Échec non repris';
  UPDATE app.email_queue SET claimed_at = now() - interval '6 minutes', attempts = 3;
  SELECT count(*) INTO n FROM app.claim_email_batch(); ASSERT n = 0, 'Plus de trois essais';
  PERFORM app.email_sent(id) FROM app.email_queue;

  INSERT INTO app.price_versions (id, booking_id, total_cents, created_by) VALUES (pv, bk, 7000, a); UPDATE app.bookings SET price_version_id = pv WHERE id = bk;

  -- Confirmation, deux changements d'heure (un seul message), puis annulation par le client
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  PERFORM app.set_booking_status(bk, 'confirmed'); RESET ROLE;
  SELECT string_agg(kind, ',') INTO k FROM app.claim_email_batch(); ASSERT k = 'client_confirmed', format('Confirmation : %s', k);
  UPDATE app.bookings SET pickup_at = now() + interval '6 hours' WHERE id = bk; UPDATE app.bookings SET pickup_at = now() + interval '7 hours' WHERE id = bk;
  UPDATE app.email_queue SET sent_at = now() WHERE kind = 'client_confirmed';
  SELECT string_agg(kind, ',') INTO k FROM app.claim_email_batch(); ASSERT k = 'client_rescheduled', format('Horaire : %s', k);
  PERFORM app.public_cancel_by_client(tracking_token) FROM app.bookings WHERE id = bk;
  SELECT string_agg(kind, ',') INTO k FROM app.claim_email_batch(); ASSERT k = 'driver_cancelled', format('Annulation client : %s', k);

  -- Refus par le chauffeur ; la demande refusée avant l'envoi ne laisse partir que l'annulation
  INSERT INTO app.bookings (owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, channel) VALUES (a, cl, 'own', 'draft', 'D', 'A', now() + interval '5 hours', 'qr') RETURNING id INTO b2;
  UPDATE app.bookings SET status = 'cancelled' WHERE id = b2;
  SELECT string_agg(q.kind, ',') INTO k FROM app.claim_email_batch() q WHERE q.booking_id = b2; ASSERT k = 'client_cancelled', format('Refus : %s', k);

  -- Client sans adresse, chauffeur qui a coupé les e-mails : rien
  UPDATE app.drivers SET email_alerts = false WHERE id = a;
  INSERT INTO app.bookings (owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, channel) VALUES (a, muet, 'own', 'draft', 'D', 'A', now() + interval '5 hours', 'page') RETURNING id INTO b3;
  SELECT count(*) INTO n FROM app.claim_email_batch() q WHERE q.booking_id = b3; ASSERT n = 0, 'E-mail sans destinataire';

  -- Téléphone : la demande directe et l'annulation sonnent, une étape ordinaire non
  DELETE FROM app.notifications;
  INSERT INTO app.notifications (recipient_id, kind, title, body) VALUES (a, 'booking_request', 'Nouvelle demande de réservation', 'x'), (a, 'ride_status', 'Client en retard', 'x'), (a, 'ride_status', 'Client à bord', 'x'), (a, 'account_update', 'Demande passager : annulation', 'x'), (a, 'account_update', 'Pièce acceptée', 'x');
  SELECT string_agg(title, ',' ORDER BY title) INTO k FROM app.claim_push_batch(); ASSERT k = 'Client en retard,Demande passager : annulation,Nouvelle demande de réservation', format('Téléphone : %s', k);

  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  UPDATE app.drivers SET email_alerts = true WHERE id = a;
  FOREACH k IN ARRAY ARRAY['SELECT 1 FROM app.email_queue', 'SELECT app.claim_email_batch()', 'SELECT app.email_sent(1)'] LOOP
    BEGIN EXECUTE k; msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Accès ouvert : ' || k;
  END LOOP;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
