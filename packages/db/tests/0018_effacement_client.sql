DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  cl uuid := gen_random_uuid(); cl2 uuid := gen_random_uuid(); bk uuid; bk2 uuid; n int; failed boolean; r record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name, phone, email, company, notes)
  VALUES (cl, a, 'Mme Fictive', '+33600000009', 'fictive@example.com', 'ACME (test)', 'Préfère la banquette arrière'),
         (cl2, a, 'M. Autre', '+33600000008', NULL, NULL, NULL);
  -- Course terminée de Mme Fictive (avec passager, message, notes, facture) ; course à venir de M. Autre
  INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at, client_message, driver_notes)
  VALUES (a, cl, 'draft', 'Gare', 'Aéroport', now() - interval '3 days', 'Vol AF 123', 'Sonner au 2e') RETURNING id INTO bk;
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bk, 'Mme Fictive', '+33600000009');
  INSERT INTO app.price_versions (booking_id, total_cents, created_by) VALUES (bk, 5000, a);
  UPDATE app.bookings SET price_version_id = (SELECT id FROM app.price_versions WHERE booking_id = bk), status = 'confirmed' WHERE id = bk;
  UPDATE app.bookings SET status = 'cancelled' WHERE id = bk;
  INSERT INTO app.documents (booking_id, kind, issuer_driver_id, recipient_label, number, title, amount_cents, vat_bp, test_mode)
  VALUES (bk, 'facture', a, 'Mme Fictive', 'TEST-0001', 'Facture de transport', 5000, 1000, true);
  INSERT INTO app.notifications (recipient_id, kind, title, body) VALUES (a, 'ride_status', 'Nouvelle demande', 'Mme Fictive · 18/12 08:00');
  INSERT INTO app.notifications (recipient_id, kind, title, body) VALUES (b, 'ride_status', 'Autre', 'Mme Fictive chez B');
  INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
  VALUES (a, cl2, 'draft', 'Gare', 'Aéroport', now() + interval '3 days') RETURNING id INTO bk2;

  SET LOCAL ROLE app_user;
  -- 1. Un autre chauffeur ne peut pas effacer le client de A
  PERFORM set_config('app.user_id', b::text, true);
  failed := false;
  BEGIN PERFORM app.client_erase(cl); EXCEPTION WHEN no_data_found THEN failed := true; END;
  ASSERT failed, 'B efface un client de A';
  -- 2. Course à venir : refus
  PERFORM set_config('app.user_id', a::text, true);
  failed := false;
  BEGIN PERFORM app.client_erase(cl2); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Effacement avec une course à venir';
  -- 3. Effacement
  PERFORM app.client_erase(cl);
  RESET ROLE;
  SELECT * INTO r FROM app.clients WHERE id = cl;
  ASSERT r.full_name = 'Client effacé' AND r.phone IS NULL AND r.email IS NULL AND r.company IS NULL AND r.notes IS NULL, format('Client : %s', r);
  SELECT * INTO r FROM app.booking_passengers WHERE booking_id = bk;
  ASSERT r.full_name = 'Client effacé' AND r.phone IS NULL, 'Passager non effacé';
  SELECT * INTO r FROM app.bookings WHERE id = bk;
  ASSERT r.client_message IS NULL AND r.driver_notes IS NULL AND r.pickup_address = 'Gare', 'Course mal traitée';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND body = 'Client effacé · 18/12 08:00'; ASSERT n = 1, 'Notification non effacée';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = b AND body = 'Mme Fictive chez B'; ASSERT n = 1, 'Notification d''un autre chauffeur modifiée';
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk AND recipient_label = 'Mme Fictive'; ASSERT n = 1, 'Facture modifiée (obligation comptable)';
  SELECT count(*) INTO n FROM app.audit_logs WHERE action = 'client.erased' AND entity_id = cl; ASSERT n = 1, 'Journal absent';
  SELECT count(*) INTO n FROM app.clients WHERE id = cl2 AND full_name = 'M. Autre'; ASSERT n = 1, 'Autre client touché';

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
