-- Test : informations de facturation, TVA selon le régime, données des documents (données fictives).
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  c uuid := '33333333-3333-3333-3333-333333333333';
  cl uuid := gen_random_uuid(); bk uuid := gen_random_uuid(); pv uuid := gen_random_uuid(); sh uuid;
  bk2 uuid := gen_random_uuid(); pv2 uuid := gen_random_uuid();
  doc_a uuid; doc_b uuid; doc_a2 uuid; n int; r record; failed boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver'), (c, 'C (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status, siret) VALUES
    (a, 'test-a', 'Société A', 'verified', '12345678900011'), (b, 'test-b', 'Société B', 'verified', NULL), (c, 'test-c', 'Société C', 'verified', NULL);

  -- 1. Chaque chauffeur renseigne ses informations ; le régime n'accepte que deux valeurs
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  UPDATE app.drivers SET billing_address = '1 rue de Test, 44000 Nantes', vat_regime = 'assujetti', vat_number = 'FR12345678901', vtc_registry = 'EVTC044000001' WHERE id = a;
  INSERT INTO app.vehicles (driver_id, make, model, plate) VALUES (a, 'Peugeot', '508', 'AA-123-AA');
  failed := false;
  BEGIN UPDATE app.drivers SET vat_regime = 'autre' WHERE id = a; EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Régime de TVA inconnu accepté';
  PERFORM set_config('app.user_id', b::text, true);
  UPDATE app.drivers SET billing_address = '2 rue de Test, 44000 Nantes', vat_regime = 'franchise' WHERE id = b;
  INSERT INTO app.vehicles (driver_id, make, model, plate) VALUES (b, 'Toyota', 'Corolla', 'BB-456-BB');
  RESET ROLE;

  -- 2. Course partagée terminée : TVA selon le régime de chaque émetteur
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client & Fils <test>');
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, passengers)
  VALUES (bk, a, cl, 'own', 'draft', 'Gare', 'Aéroport', now() + interval '2 days', 2);
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, bk, 7000);
  UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
  PERFORM app.set_booking_status(bk, 'confirmed');
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at)
  VALUES (bk, a, b, 1500, now() + interval '1 day') RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.accept_share(sh);
  PERFORM app.set_booking_status(bk, 'en_route');
  PERFORM app.set_booking_status(bk, 'arrived');
  PERFORM app.set_booking_status(bk, 'on_board');
  PERFORM app.set_booking_status(bk, 'completed');
  RESET ROLE;
  SELECT id INTO doc_a FROM app.documents WHERE booking_id = bk AND issuer_driver_id = a AND kind = 'facture';
  SELECT id INTO doc_b FROM app.documents WHERE booking_id = bk AND issuer_driver_id = b AND kind = 'facture';
  SELECT count(*) INTO n FROM app.documents WHERE id = doc_a AND vat_bp = 1000; ASSERT n = 1, 'Assujetti : TVA 10 % attendue';
  SELECT count(*) INTO n FROM app.documents WHERE id = doc_b AND vat_bp = 0; ASSERT n = 1, 'Franchise : TVA 0 attendue';

  -- 3. Régime inconnu : taux vide ; changer de régime ne modifie pas une facture émise
  UPDATE app.drivers SET vat_regime = NULL WHERE id = a;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at)
  VALUES (bk2, a, cl, 'own', 'draft', 'Centre', 'Gare', now() + interval '3 days');
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv2, bk2, 3000);
  UPDATE app.bookings SET price_version_id = pv2 WHERE id = bk2;
  PERFORM app.set_booking_status(bk2, 'confirmed');
  PERFORM app.set_booking_status(bk2, 'accepted');
  PERFORM app.set_booking_status(bk2, 'en_route');
  PERFORM app.set_booking_status(bk2, 'arrived');
  PERFORM app.set_booking_status(bk2, 'on_board');
  PERFORM app.set_booking_status(bk2, 'completed');
  RESET ROLE;
  SELECT id INTO doc_a2 FROM app.documents WHERE booking_id = bk2 AND kind = 'facture';
  SELECT count(*) INTO n FROM app.documents WHERE id = doc_a2 AND vat_bp IS NULL; ASSERT n = 1, 'Régime inconnu : taux vide attendu';
  SELECT count(*) INTO n FROM app.documents WHERE id = doc_a AND vat_bp = 1000; ASSERT n = 1, 'Facture émise modifiée par le changement de régime';
  UPDATE app.drivers SET vat_regime = 'assujetti' WHERE id = a;

  -- 4. Données du PDF : seulement pour qui peut lire le document
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  SELECT * INTO r FROM app.document_pdf_data(doc_a);
  ASSERT r.number IS NOT NULL AND r.seller_name = 'Société A' AND r.seller_siret = '12345678900011' AND r.seller_vat_regime = 'assujetti'
     AND r.seller_vat_number = 'FR12345678901' AND r.seller_address = '1 rue de Test, 44000 Nantes' AND r.recipient = 'Client & Fils <test>',
     format('Facture du détenteur inattendue : %s', r);
  ASSERT r.amount_cents = 7000 AND r.vat_bp = 1000 AND r.pickup_address = 'Gare' AND r.passengers = 2 AND r.test_mode, 'Course de la facture inattendue';
  ASSERT r.vehicle_plate = 'BB-456-BB' AND r.vehicle_label = 'Toyota Corolla', format('Véhicule du chauffeur qui roule attendu : %s', r.vehicle_plate);
  SELECT * INTO r FROM app.document_pdf_data(doc_b);
  ASSERT r.seller_name = 'Société B' AND r.seller_vat_regime = 'franchise' AND r.recipient = 'Société A', 'Le détenteur lit la facture de sous-traitance';

  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.document_pdf_data(doc_a); ASSERT n = 0, 'Le collègue lit la facture du client';
  SELECT count(*) INTO n FROM app.document_pdf_data(doc_b); ASSERT n = 1, 'Le collègue ne lit pas sa propre facture';
  PERFORM set_config('app.user_id', c::text, true);
  SELECT count(*) INTO n FROM app.document_pdf_data(doc_a); ASSERT n = 0, 'Un autre chauffeur lit la facture';
  SELECT count(*) INTO n FROM app.document_pdf_data(gen_random_uuid()); ASSERT n = 0, 'Document inconnu : une ligne';

  RAISE EXCEPTION 'TESTS_OK';
END
$test$;
