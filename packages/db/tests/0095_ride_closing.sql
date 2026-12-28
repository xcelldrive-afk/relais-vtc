-- Test : fin de course (rappel, facture du client). Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '95000000-0000-4000-8000-00000000000a'; z uuid := '95000000-0000-4000-8000-00000000000b';
  bk uuid; tok text; r record; n int; v boolean; k text; ok boolean; f text;
BEGIN
  DELETE FROM app.email_queue; DELETE FROM app.notifications;
  INSERT INTO app.profiles (id, display_name, email) VALUES (a, 'A fictif', 'a@example.test'), (z, 'Z fictif', 'z@example.test');
  INSERT INTO app.drivers (id, slug, company_name, status, billing_address, siret, vat_regime) VALUES (a, 'fictif-95-a', 'Fictif A', 'verified', '1 rue Exemple, 44000 Nantes', '12345678900011', 'franchise'), (z, 'fictif-95-z', 'Fictif Z', 'verified', NULL, NULL, NULL);
  SELECT booking_id INTO bk FROM app.public_booking_request(jsonb_build_object('slug', 'fictif-95-a', 'clientName', 'Client Fictif', 'phone', '+33600000095', 'email', 'client@example.test',
    'pickupLabel', 'Départ', 'pickupLon', -1.55, 'pickupLat', 47.21, 'dropoffLabel', 'Arrivée', 'dropoffLon', -1.61, 'dropoffLat', 47.15,
    'pickupAt', now() + interval '1 day', 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 9000, 'durationS', 1800));
  SELECT tracking_token INTO tok FROM app.bookings WHERE id = bk;
  PERFORM set_config('app.user_id', a::text, true);
  PERFORM app.set_booking_status(bk, 'confirmed'); PERFORM app.set_booking_status(bk, 'accepted');
  -- Course de tout à l'heure : l'heure ne se recule pas autrement que pour ce test.
  ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET pickup_at = now() - interval '2 hours' WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  PERFORM app.set_booking_status(bk, 'en_route');
  PERFORM app.set_booking_status(bk, 'arrived'); PERFORM app.set_booking_status(bk, 'on_board');
  DELETE FROM app.email_queue; DELETE FROM app.notifications;

  -- Rappel : trajet de 30 min + 1 h de marge, une seule fois, au chauffeur qui roule
  ASSERT app.remind_open_rides(now() + interval '80 minutes') = 0, 'Rappel trop tôt';
  SELECT count(*) INTO n FROM app.my_rides_left_open(); ASSERT n = 0, 'Accueil trop tôt';
  ASSERT app.remind_open_rides(now() + interval '91 minutes') = 1, 'Rappel';
  ASSERT app.remind_open_rides(now() + interval '3 hours') = 0, 'Rappel en double';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND title = 'Course à terminer' AND link = '/espace/courses/' || bk; ASSERT n = 1, 'Notification';
  UPDATE app.booking_status_events SET at = at - interval '2 hours' WHERE booking_id = bk;
  SET LOCAL ROLE app_user;
  SELECT count(*) INTO n FROM app.my_rides_left_open(); ASSERT n = 1, 'Accueil';
  PERFORM set_config('app.user_id', z::text, true); SELECT count(*) INTO n FROM app.my_rides_left_open(); ASSERT n = 0, 'Course d''un collègue visible';
  RESET ROLE; PERFORM set_config('app.user_id', a::text, true);

  -- Pas de facture avant la fin
  SELECT count(*) INTO n FROM app.public_ride_invoice(tok); ASSERT n = 0, 'Facture avant la fin';
  PERFORM app.set_booking_status(bk, 'completed');
  ASSERT (SELECT count(*) FROM app.my_rides_left_open()) = 0, 'Course terminée encore ouverte';
  -- Société incomplète (forme juridique absente) : le chauffeur le voit, le client ne reçoit rien
  SELECT count(*) INTO n FROM app.public_ride_invoice(tok); ASSERT n = 0, 'Facture à trous remise';
  ASSERT app.my_client_invoice_visible(bk) IS FALSE, 'Alerte du chauffeur';
  SELECT string_agg(kind, ',') INTO k FROM app.email_queue; ASSERT k = 'client_invoice', format('File : %s', k);
  INSERT INTO app.driver_letterheads (driver_id, legal_form, owner_name) VALUES (a, 'EI', 'A Fictif');
  SELECT * INTO r FROM app.public_ride_invoice(tok);
  ASSERT r.number LIKE '%FA-%' AND r.amount_cents = 5000 AND r.recipient = 'Client Fictif' AND r.seller->>'legalForm' = 'EI', 'Facture du client';
  ASSERT app.my_client_invoice_visible(bk), 'Facture visible';
  ASSERT (SELECT count(*) FROM app.public_invoices_ready(ARRAY[tok, 'inconnu'])) = 1, 'Factures prêtes';
  SELECT count(*) INTO n FROM app.public_ride_invoice('inconnu'); ASSERT n = 0, 'Jeton inconnu';
  PERFORM set_config('app.user_id', z::text, true); ASSERT app.my_client_invoice_visible(bk) IS NULL, 'Lecture par un collègue';
  -- E-mail : part même si l'heure de départ est passée, avec le montant dû
  SELECT * INTO r FROM app.claim_email_batch(); ASSERT r.kind = 'client_invoice' AND r.total_cents = 5000 AND r.to_email = 'client@example.test', 'E-mail';
  -- Assistance et plateformes : autre circuit
  UPDATE app.driver_letterheads SET legal_form = 'SASU', capital = NULL WHERE driver_id = a;
  ASSERT NOT app.seller_ready(a), 'Capital manquant';

  FOREACH f IN ARRAY ARRAY['app.public_ride_invoice(text)', 'app.public_invoices_ready(text[])', 'app.remind_open_rides(timestamptz)', 'app.client_invoice_id(app.bookings)', 'app.seller_ready(uuid)', 'app.claim_email_batch(int)', 'app.claim_push_batch(int)', 'app.queue_booking_emails()'] LOOP
    ASSERT NOT has_function_privilege('app_user', f, 'EXECUTE'), f || ' ouverte';
  END LOOP;
  ASSERT NOT has_table_privilege('app_user', 'app.ride_reminders', 'SELECT'), 'Rappels lisibles';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
