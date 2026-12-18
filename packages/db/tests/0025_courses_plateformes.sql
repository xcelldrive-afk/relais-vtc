DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  bk uuid := gen_random_uuid(); bk2 uuid := gen_random_uuid(); pv uuid := gen_random_uuid(); pv2 uuid := gen_random_uuid();
  sh uuid; n int; failed boolean; r record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified');

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  -- 1. Le chauffeur enregistre une course de plateforme, sans client, au prix de la plateforme
  INSERT INTO app.bookings (id, owner_driver_id, source, platform, platform_ref, status, pickup_address, dropoff_address, pickup_at)
  VALUES (bk, a, 'platform', 'booking_taxi', 'BT-123', 'draft', 'Aéroport', 'Gare', now() + interval '2 days');
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bk, 'M. Passager', NULL);
  INSERT INTO app.price_versions (id, booking_id, total_cents, breakdown) VALUES (pv, bk, 4200, '{"platform":"booking_taxi"}');
  UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
  PERFORM app.set_booking_status(bk, 'confirmed');
  SELECT count(*) INTO n FROM app.bookings WHERE id = bk AND status = 'confirmed' AND client_id IS NULL; ASSERT n = 1, 'Course de plateforme non confirmée';

  -- 2. Même référence, même plateforme (casse ignorée) : refusée
  failed := false;
  BEGIN
    INSERT INTO app.bookings (owner_driver_id, source, platform, platform_ref, status, pickup_address, dropoff_address, pickup_at)
    VALUES (a, 'platform', 'booking_taxi', 'bt-123', 'draft', 'A', 'B', now() + interval '2 days');
  EXCEPTION WHEN unique_violation THEN failed := true; END;
  ASSERT failed, 'Doublon de référence accepté';
  -- même référence sur une autre plateforme : acceptée
  INSERT INTO app.bookings (id, owner_driver_id, source, platform, platform_ref, status, pickup_address, dropoff_address, pickup_at)
  VALUES (bk2, a, 'platform', 'transferz', 'BT-123', 'draft', 'Aéroport', 'Gare', now() + interval '3 days');

  -- 3. Plateforme obligatoire pour une course de plateforme, interdite pour une course perso
  failed := false;
  BEGIN
    INSERT INTO app.bookings (owner_driver_id, source, status, pickup_address, dropoff_address, pickup_at)
    VALUES (a, 'platform', 'draft', 'A', 'B', now() + interval '2 days');
  EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Course de plateforme sans plateforme';
  failed := false;
  BEGIN
    INSERT INTO app.bookings (owner_driver_id, source, platform, status, pickup_address, dropoff_address, pickup_at)
    VALUES (a, 'own', 'mozio', 'draft', 'A', 'B', now() + interval '2 days');
  EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Course perso avec une plateforme';

  -- 4. Un chauffeur ne crée pas d'autre origine (réservation publique, partenaire…)
  failed := false;
  BEGIN
    INSERT INTO app.bookings (owner_driver_id, source, status, pickup_address, dropoff_address, pickup_at)
    VALUES (a, 'public', 'draft', 'A', 'B', now() + interval '2 days');
  EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Origine « public » créée par un chauffeur';

  -- 5. Plateforme et référence ne changent plus (ni par le chauffeur, faute de droit, ni côté serveur, par le déclencheur)
  failed := false;
  BEGIN UPDATE app.bookings SET platform_ref = 'AUTRE' WHERE id = bk; EXCEPTION WHEN raise_exception OR insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Référence modifiée';
  failed := false;
  BEGIN UPDATE app.bookings SET platform = 'mozio' WHERE id = bk; EXCEPTION WHEN raise_exception OR insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Plateforme modifiée';

  RESET ROLE;
  -- 6. Course terminée sans partage : registre écrit, aucune facture de transport (la plateforme facture le passager)
  UPDATE app.bookings SET assigned_driver_id = a, status = 'accepted' WHERE id = bk;
  UPDATE app.bookings SET status = 'en_route' WHERE id = bk;
  UPDATE app.bookings SET status = 'arrived' WHERE id = bk;
  UPDATE app.bookings SET status = 'on_board' WHERE id = bk;
  UPDATE app.bookings SET status = 'completed' WHERE id = bk;
  failed := false;
  BEGIN UPDATE app.bookings SET platform_ref = 'AUTRE' WHERE id = bk; EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Référence modifiée côté serveur';
  SELECT count(*) INTO n FROM app.ledger_transactions WHERE booking_id = bk; ASSERT n = 1, 'Registre absent';
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk AND kind = 'facture'; ASSERT n = 0, format('Facture créée pour une course de plateforme : %s', n);

  -- 7. Course de plateforme partagée : le collègue facture la sous-traitance au détenteur, rien d'autre
  INSERT INTO app.price_versions (id, booking_id, total_cents, created_by) VALUES (pv2, bk2, 5000, a);
  UPDATE app.bookings SET price_version_id = pv2, status = 'confirmed' WHERE id = bk2;
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk2, a, b, 1000) RETURNING id INTO sh;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.accept_share(sh);
  RESET ROLE;
  UPDATE app.bookings SET status = 'en_route' WHERE id = bk2;
  UPDATE app.bookings SET status = 'arrived' WHERE id = bk2;
  UPDATE app.bookings SET status = 'on_board' WHERE id = bk2;
  UPDATE app.bookings SET status = 'completed' WHERE id = bk2;
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk2 AND kind = 'facture' AND issuer_driver_id = a; ASSERT n = 0, 'Facture du détenteur pour une course de plateforme';
  SELECT * INTO r FROM app.documents WHERE booking_id = bk2 AND kind = 'facture' AND issuer_driver_id = b;
  ASSERT FOUND AND r.title = 'Facture de sous-traitance' AND r.recipient_label = 'Société A', format('Sous-traitance : %s', r);

  -- 8. Course perso : toujours facturée au client (pas de régression)
  DECLARE cl uuid := gen_random_uuid(); bk3 uuid; BEGIN
    INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Mme Fictive');
    INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
    VALUES (a, cl, 'draft', 'Gare', 'Aéroport', now() + interval '1 day') RETURNING id INTO bk3;
    INSERT INTO app.price_versions (booking_id, total_cents, created_by) VALUES (bk3, 3000, a);
    UPDATE app.bookings SET price_version_id = (SELECT id FROM app.price_versions WHERE booking_id = bk3), status = 'confirmed' WHERE id = bk3;
    UPDATE app.bookings SET assigned_driver_id = a, status = 'accepted' WHERE id = bk3;
    UPDATE app.bookings SET status = 'en_route' WHERE id = bk3;
    UPDATE app.bookings SET status = 'arrived' WHERE id = bk3;
    UPDATE app.bookings SET status = 'on_board' WHERE id = bk3;
    UPDATE app.bookings SET status = 'completed' WHERE id = bk3;
    SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk3 AND kind = 'facture' AND issuer_driver_id = a AND recipient_label = 'Mme Fictive';
    ASSERT n = 1, 'Course perso non facturée';
  END;

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
