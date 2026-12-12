-- Test du premier parcours et des règles de sécurité (données fictives).
-- À lancer sur une branche Neon de test, jamais sur main.
-- Tout se déroule dans un seul bloc : à la fin, l'exception « TESTS_OK » annule toutes les écritures.
-- Résultat attendu : ERROR TESTS_OK. Toute autre erreur indique la règle qui a échoué.
DO $test$
DECLARE
  a  uuid := '11111111-1111-1111-1111-111111111111';  -- chauffeur A, détient le client
  b  uuid := '22222222-2222-2222-2222-222222222222';  -- chauffeur B, collègue qui roule
  c  uuid := '33333333-3333-3333-3333-333333333333';  -- chauffeur C, sans rapport
  cl uuid; bk uuid; pv uuid; pv2 uuid; sh uuid; tx uuid; tx2 uuid;
  n  int; failed boolean; sp record;
BEGIN
  -- Préparation (rôle propriétaire)
  INSERT INTO app.profiles (id, display_name) VALUES (a, 'Chauffeur A (test)'), (b, 'Chauffeur B (test)'), (c, 'Chauffeur C (test)');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES
    (a, 'test-a', 'Test A', 'verified'), (b, 'test-b', 'Test B', 'verified'), (c, 'test-c', 'Test C', 'verified');

  -- 1. A crée son client, une course, fige le prix et confirme
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (owner_driver_id, full_name, phone) VALUES (a, 'Client fictif', '0600000000') RETURNING id INTO cl;
  INSERT INTO app.bookings (owner_driver_id, client_id, pickup_address, dropoff_address, pickup_at)
  VALUES (a, cl, 'Gare de Nantes', 'Aéroport Nantes Atlantique', now() + interval '1 day') RETURNING id INTO bk;
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bk, 'Passager fictif', '0611111111');
  INSERT INTO app.price_versions (booking_id, total_cents, distance_m) VALUES (bk, 7000, 14000) RETURNING id INTO pv;
  UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
  PERFORM app.set_booking_status(bk, 'confirmed');

  -- 2. B ne voit ni la course ni les clients de A
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.bookings WHERE id = bk;  ASSERT n = 0, 'B voit la course de A avant partage';
  SELECT count(*) INTO n FROM app.clients;                 ASSERT n = 0, 'B voit les clients de A';

  -- 3. A partage la course à B (15 %)
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk, a, b, 1500) RETURNING id INTO sh;

  -- 4. C ne voit pas une offre destinée à B
  PERFORM set_config('app.user_id', c::text, true);
  SELECT count(*) INTO n FROM app.bookings WHERE id = bk;  ASSERT n = 0, 'C voit une offre destinée à B';
  failed := false;
  BEGIN PERFORM app.accept_share(sh); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'C a pu accepter une offre destinée à B';

  -- 5. B voit l'offre, pas le passager ; il accepte ; le passager devient visible
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.bookings WHERE id = bk;          ASSERT n = 1, 'B ne voit pas l''offre';
  SELECT count(*) INTO n FROM app.booking_passenger(bk);           ASSERT n = 0, 'B voit le passager avant acceptation';
  PERFORM app.accept_share(sh);
  SELECT count(*) INTO n FROM app.booking_passenger(bk);           ASSERT n = 1, 'B ne voit pas le passager après acceptation';
  SELECT count(*) INTO n FROM app.clients;                         ASSERT n = 0, 'B voit le fichier clients de A';
  failed := false;
  BEGIN INSERT INTO app.shares (booking_id, from_driver_id, commission_bp) VALUES (bk, b, 1000);
  EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'B a pu repartager la course';

  -- 6. A ne peut plus changer le prix ni son statut de vérification
  PERFORM set_config('app.user_id', a::text, true);
  failed := false;
  BEGIN
    INSERT INTO app.price_versions (booking_id, total_cents) VALUES (bk, 9000) RETURNING id INTO pv2;
    UPDATE app.bookings SET price_version_id = pv2 WHERE id = bk;
  EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Le prix a pu changer après confirmation';
  failed := false;
  BEGIN UPDATE app.drivers SET status = 'suspended' WHERE id = a; EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Un chauffeur a pu changer son statut de vérification';
  failed := false;
  BEGIN PERFORM app.set_booking_status(bk, 'en_route'); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Le détenteur a pu passer « en route » à la place du chauffeur qui roule';

  -- 7. B fait la course jusqu'au bout ; un retour en arrière est refusé
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.set_booking_status(bk, 'en_route');
  PERFORM app.set_booking_status(bk, 'arrived');
  PERFORM app.set_booking_status(bk, 'on_board');
  PERFORM app.set_booking_status(bk, 'completed');
  failed := false;
  BEGIN PERFORM app.set_booking_status(bk, 'en_route'); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Retour de « terminée » à « en route » accepté';
  failed := false;
  BEGIN PERFORM app.record_booking_settlement(bk, 'pirate'); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Un chauffeur a pu écrire dans le registre';

  -- 8. Le serveur enregistre la répartition (mode test), deux fois avec la même clé
  RESET ROLE;
  PERFORM set_config('app.user_id', '', true);
  tx  := app.record_booking_settlement(bk, 'stripe-evt-test-1');
  tx2 := app.record_booking_settlement(bk, 'stripe-evt-test-1');
  ASSERT tx = tx2, 'La clé d''idempotence n''a pas empêché le double enregistrement';
  SELECT count(*) INTO n FROM app.ledger_transactions WHERE booking_id = bk; ASSERT n = 1, 'Deux transactions pour une course';
  SELECT count(*) INTO n FROM app.ledger_entries e JOIN app.ledger_accounts ac ON ac.id = e.account_id WHERE e.transaction_id = tx AND (
       (ac.kind = 'client_receivable' AND e.amount_cents =  7000)
    OR (ac.kind = 'stripe_fees'       AND e.amount_cents =  -130)
    OR (ac.kind = 'platform_revenue'  AND e.amount_cents =  -344)
    OR (ac.kind = 'sharer_commission' AND ac.owner_id = a AND e.amount_cents = -1031)
    OR (ac.kind = 'driver_earnings'   AND ac.owner_id = b AND e.amount_cents = -5495));
  ASSERT n = 5, format('Répartition 70 € incorrecte (%s lignes conformes sur 5)', n);
  failed := false;
  BEGIN PERFORM app.record_booking_settlement(bk, 'stripe-evt-reel', false); EXCEPTION WHEN OTHERS THEN failed := true; END;
  ASSERT failed, 'Un paiement réel a été accepté avant validation juridique';

  -- 9. Chacun ne lit que ses propres écritures
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.ledger_entries; ASSERT n = 1, 'B voit des écritures qui ne sont pas à lui';
  PERFORM set_config('app.user_id', a::text, true);
  SELECT count(*) INTO n FROM app.ledger_entries WHERE amount_cents = -1031; ASSERT n = 1, 'A ne voit pas sa commission';
  SELECT count(*) INTO n FROM app.ledger_entries; ASSERT n = 1, 'A voit des écritures qui ne sont pas à lui';
  failed := false;
  BEGIN SELECT count(*) INTO n FROM app.audit_logs; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Le journal d''audit est lisible par un chauffeur';

  -- 10. Réservation grand public : 30 €, commission 15 %
  sp := app.compute_split(3000, 1500);
  ASSERT (sp.stripe_cents, sp.platform_cents, sp.sharer_cents, sp.driver_cents) = (70::bigint, 440::bigint, 0::bigint, 2490::bigint),
    'Répartition grand public 30 € incorrecte';

  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END
$test$;
