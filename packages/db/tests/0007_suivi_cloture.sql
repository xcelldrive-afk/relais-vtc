-- Test : suivi d'une course partagée, notifications, répartition et factures à la clôture (données fictives).
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';  -- détenteur
  b uuid := '22222222-2222-2222-2222-222222222222';  -- collègue qui roule
  cl uuid := gen_random_uuid(); bk uuid := gen_random_uuid(); pv uuid := gen_random_uuid(); sh uuid;
  bk2 uuid := gen_random_uuid(); pv2 uuid := gen_random_uuid();
  bk3 uuid := gen_random_uuid(); pv3 uuid := gen_random_uuid();
  yr text := to_char(now() AT TIME ZONE 'Europe/Paris', 'YYYY');
  n int; t text; amt bigint; failed boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified');
  -- Depuis 0008 : taux de TVA selon le régime du détenteur (inconnu = pas de taux figé)
  UPDATE app.drivers SET vat_regime = 'assujetti' WHERE id = a;

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at)
  VALUES (bk, a, cl, 'own', 'draft', 'Gare', 'Aéroport', now() + interval '2 days');
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, bk, 7000);
  UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
  PERFORM app.set_booking_status(bk, 'confirmed');
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at)
  VALUES (bk, a, b, 1500, now() + interval '1 day') RETURNING id INTO sh;

  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.accept_share(sh);

  -- 1. Le collègue fait avancer la course : le détenteur est prévenu à chaque étape
  PERFORM app.set_booking_status(bk, 'en_route');
  PERFORM app.set_booking_status(bk, 'arrived');
  PERFORM app.set_booking_status(bk, 'on_board');
  RESET ROLE;
  SELECT string_agg(title, ' / ' ORDER BY id) INTO t FROM app.notifications WHERE recipient_id = a AND kind = 'ride_status';
  ASSERT t = 'Ton collègue est en route / Ton collègue est sur place / Client à bord', format('Notifications : %s', t);
  SELECT body INTO t FROM app.notifications WHERE recipient_id = a AND kind = 'ride_status' ORDER BY id LIMIT 1;
  ASSERT t LIKE 'Société B · course du % à %', format('Texte : %s', t);
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = b AND kind = 'ride_status';
  ASSERT n = 0, 'Le collègue s''est prévenu lui-même';
  SELECT count(*) INTO n FROM app.ledger_transactions WHERE booking_id = bk; ASSERT n = 0, 'Répartition avant la fin';

  -- 2. Fin de course : répartition (exemple de référence) et factures
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.set_booking_status(bk, 'completed');
  RESET ROLE;
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND kind = 'ride_status' AND title = 'Course terminée';
  ASSERT n = 1, 'Détenteur non prévenu de la fin';
  SELECT -sum(e.amount_cents) INTO amt FROM app.ledger_entries e JOIN app.ledger_accounts ac ON ac.id = e.account_id
    JOIN app.ledger_transactions tx ON tx.id = e.transaction_id
    WHERE tx.booking_id = bk AND ac.kind = 'driver_earnings' AND ac.owner_id = b;
  ASSERT amt = 5495, format('Chauffeur qui roule : %s au lieu de 5495', amt);
  SELECT -sum(e.amount_cents) INTO amt FROM app.ledger_entries e JOIN app.ledger_accounts ac ON ac.id = e.account_id
    JOIN app.ledger_transactions tx ON tx.id = e.transaction_id
    WHERE tx.booking_id = bk AND ac.kind = 'sharer_commission' AND ac.owner_id = a;
  ASSERT amt = 1031, format('Partageur : %s au lieu de 1031', amt);
  SELECT -sum(e.amount_cents) INTO amt FROM app.ledger_entries e JOIN app.ledger_accounts ac ON ac.id = e.account_id
    JOIN app.ledger_transactions tx ON tx.id = e.transaction_id
    WHERE tx.booking_id = bk AND ac.kind = 'platform_revenue';
  ASSERT amt = 344, format('Plateforme : %s au lieu de 344', amt);
  SELECT count(*) INTO n FROM app.ledger_transactions WHERE booking_id = bk AND test_mode; ASSERT n = 1, 'Répartition absente ou hors mode test';

  SELECT count(*) INTO n FROM app.documents
   WHERE booking_id = bk AND kind = 'facture' AND issuer_driver_id = a AND title = 'Facture de transport'
     AND amount_cents = 7000 AND vat_bp = 1000 AND recipient_label = 'Client fictif' AND number = 'FA-' || yr || '-00001' AND test_mode;
  ASSERT n = 1, 'Facture de transport absente ou incorrecte';
  SELECT count(*) INTO n FROM app.documents
   WHERE booking_id = bk AND kind = 'facture' AND issuer_driver_id = b AND title = 'Facture de sous-traitance'
     AND amount_cents = 5495 AND recipient_label = 'Société A' AND number = 'FA-' || yr || '-00001' AND test_mode;
  ASSERT n = 1, 'Facture de sous-traitance absente ou incorrecte';

  -- 3. Idempotence : une deuxième clôture ne change rien
  PERFORM app.close_ride(bk);
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk AND kind = 'facture'; ASSERT n = 2, format('%s factures au lieu de 2', n);
  SELECT count(*) INTO n FROM app.ledger_transactions WHERE booking_id = bk; ASSERT n = 1, 'Répartition en double';

  -- 4. Lecture : le collègue ne voit pas la facture du détenteur (prix du client) ; le détenteur voit les deux
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk; ASSERT n = 1, format('Le collègue voit %s documents au lieu de 1', n);
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk AND issuer_driver_id = a; ASSERT n = 0, 'Le collègue voit la facture du client';
  failed := false;
  BEGIN PERFORM app.close_ride(bk); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user peut appeler close_ride';
  failed := false;
  BEGIN PERFORM app.record_booking_settlement(bk, 'pirate', true); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user peut écrire une répartition';
  PERFORM set_config('app.user_id', a::text, true);
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk; ASSERT n = 2, 'Le détenteur ne voit pas les deux factures';

  -- 5. Course sans partage : le détenteur roule lui-même, ni notification ni sous-traitance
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
  SELECT count(*) INTO n FROM app.notifications WHERE kind = 'ride_status' AND recipient_id = a AND body LIKE 'Société A%';
  ASSERT n = 0, 'Le détenteur s''est prévenu lui-même';
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk2 AND kind = 'facture'; ASSERT n = 1, 'Course sans partage : une seule facture attendue';
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk2 AND number = 'FA-' || yr || '-00002'; ASSERT n = 1, 'Numérotation du détenteur sans suite';

  -- 6. Annulation par le détenteur d'une course prise : le collègue est prévenu
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at)
  VALUES (bk3, a, cl, 'own', 'draft', 'Hôtel', 'Gare', now() + interval '4 days');
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv3, bk3, 5000);
  UPDATE app.bookings SET price_version_id = pv3 WHERE id = bk3;
  PERFORM app.set_booking_status(bk3, 'confirmed');
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at)
  VALUES (bk3, a, b, 1000, now() + interval '1 day') RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.accept_share(sh);
  PERFORM set_config('app.user_id', a::text, true);
  PERFORM app.set_booking_status(bk3, 'cancelled');
  RESET ROLE;
  SELECT title || ' | ' || body INTO t FROM app.notifications WHERE recipient_id = b AND kind = 'ride_status';
  ASSERT t LIKE 'Course annulée | Société A a annulé la course du % à %', format('Annulation : %s', t);
  SELECT count(*) INTO n FROM app.ledger_transactions WHERE booking_id = bk3; ASSERT n = 0, 'Répartition sur une course annulée';

  RAISE EXCEPTION 'TESTS_OK';
END
$test$;
