-- Test : suivi par le client et annulation en ligne (données fictives). Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  cl uuid := gen_random_uuid(); bk uuid; bk2 uuid; bk3 uuid; sh uuid; tok text; tok2 text; tok3 text;
  r record; n int; t text; failed boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role, phone) VALUES (a, 'A (test)', 'driver', '+33600000001'), (b, 'B (test)', 'driver', '+33600000002');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified');
  INSERT INTO app.vehicles (driver_id, make, model, plate) VALUES (a, 'Peugeot', '508', 'AA-123-AA'), (b, 'Skoda', 'Superb', 'BB-456-BB');
  INSERT INTO app.clients (id, owner_driver_id, full_name, phone, email) VALUES (cl, a, 'Mme Fictive', '+33600000009', 'fictive@example.com');

  -- Trois courses de A : à 3 jours (partagée, offre ouverte), à 1 h (trop tard), à 3 jours acceptée par B
  FOR n IN 1..3 LOOP
    INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
    VALUES (a, cl, 'draft', 'Gare', 'Aéroport', now() + CASE n WHEN 2 THEN interval '1 hour' ELSE interval '3 days' END)
    RETURNING id, tracking_token INTO bk, tok;
    INSERT INTO app.price_versions (booking_id, total_cents, created_by) VALUES (bk, 7000, a);
    UPDATE app.bookings SET price_version_id = (SELECT id FROM app.price_versions WHERE booking_id = bk), status = 'confirmed' WHERE id = bk;
    IF n = 1 THEN bk2 := bk; tok2 := tok; END IF;
    IF n = 2 THEN tok3 := tok; END IF;
    IF n = 3 THEN bk3 := bk; tok := tok; END IF;
  END LOOP;
  ASSERT tok2 ~ '^[A-Za-z0-9_-]{24}$' AND tok2 <> tok3, 'Jetons absents ou identiques';
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk2, a, b, 1000);
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk3, a, b, 1000) RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.accept_share(sh);

  -- 1. Ce que voit le client : chauffeur qui roule, plaque quand acceptée, jamais ses propres coordonnées
  SELECT * INTO r FROM app.public_tracking(tok);
  ASSERT r.status = 'accepted' AND r.owner_company = 'Société A' AND r.driver_company = 'Société B' AND r.driver_phone = '+33600000002'
     AND r.vehicle_label = 'Skoda Superb' AND r.plate = 'BB-456-BB' AND r.total_cents = 7000 AND r.can_cancel, format('Suivi accepté : %s', r);
  SELECT * INTO r FROM app.public_tracking(tok2);
  ASSERT r.driver_company = 'Société A' AND r.plate IS NULL AND r.can_cancel, format('Suivi confirmé : %s', r);
  SELECT * INTO r FROM app.public_tracking(tok3);
  ASSERT NOT r.can_cancel, 'Annulation proposée à moins de 2 h';
  SELECT count(*) INTO n FROM app.public_tracking('inconnu-inconnu-inconnu1'); ASSERT n = 0, 'Jeton inconnu';

  -- 2. Annulation : offre ouverte retirée, détenteur prévenu, journal ; deuxième fois refusée
  t := app.public_cancel_by_client(tok2);
  SELECT count(*) INTO n FROM app.bookings WHERE id = bk2 AND status = 'cancelled'; ASSERT n = 1, 'Course non annulée';
  SELECT count(*) INTO n FROM app.shares WHERE booking_id = bk2 AND status = 'offered'; ASSERT n = 0, 'Offre restée ouverte';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND title = 'Course annulée par le client' AND body LIKE 'Mme Fictive · %';
  ASSERT n = 1, 'Détenteur non prévenu';
  SELECT count(*) INTO n FROM app.audit_logs WHERE action = 'booking.cancelled_by_client' AND entity_id = bk2; ASSERT n = 1, 'Journal absent';
  failed := false;
  BEGIN PERFORM app.public_cancel_by_client(tok2); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Course annulée deux fois';

  -- 3. Trop tard : refus, rien ne change
  failed := false;
  BEGIN PERFORM app.public_cancel_by_client(tok3); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Annulation à 1 h acceptée';

  -- 4. Course acceptée par un collègue : le collègue lit « Le client a annulé »
  PERFORM app.public_cancel_by_client(tok);
  SELECT body INTO t FROM app.notifications WHERE recipient_id = b AND title = 'Course annulée';
  ASSERT t LIKE 'Le client a annulé la course du %', format('Collègue : %s', t);

  -- 5. Jeton non modifiable par le chauffeur, fonctions fermées à app_user, « suivi » réservé
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  failed := false;
  BEGIN UPDATE app.bookings SET tracking_token = 'aaaaaaaaaaaaaaaaaaaaaaaa' WHERE id = bk2; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Jeton modifiable';
  failed := false;
  BEGIN PERFORM * FROM app.public_tracking(tok); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user lit le suivi par la fonction';
  RESET ROLE;
  failed := false;
  BEGIN UPDATE app.drivers SET slug = 'suivi' WHERE id = a; EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Lien « suivi » accepté';

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
