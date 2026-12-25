-- Test : attente du client, 15 min gratuites (60 à l'aéroport) puis 10 € par tranche de 15 min entamée, facturée seulement si le chauffeur le choisit.
-- Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '89000000-0000-4000-8000-00000000000a';  -- détenteur
  b uuid := '89000000-0000-4000-8000-00000000000b';  -- collègue qui roule
  cl uuid := gen_random_uuid(); bk uuid; pv uuid; sh uuid; r record; c record; n int; t text; msg text; tk text; amt bigint;
  t0 timestamptz := now() - interval '3 hours';
BEGIN
  -- Barème : minutes d'attente → montant
  FOR c IN SELECT * FROM (VALUES (0, 15, 0), (15, 15, 0), (16, 15, 1000), (30, 15, 1000), (31, 15, 2000), (45, 15, 2000), (60, 15, 3000), (61, 15, 4000),
      (40, 60, 0), (60, 60, 0), (61, 60, 1000), (75, 60, 1000), (76, 60, 2000)) AS v(minutes, free, cents) LOOP
    ASSERT app.waiting_amount(c.minutes * interval '1 minute', c.free, 1000) = c.cents, format('%s min : %s', c.minutes, app.waiting_amount(c.minutes * interval '1 minute', c.free, 1000));
  END LOOP;
  ASSERT app.waiting_amount(interval '15 minutes 30 seconds', 15, 1000) = 0, 'Les secondes ne comptent pas';
  ASSERT app.waiting_amount(interval '-10 minutes', 15, 1000) = 0 AND app.waiting_amount(interval '1 hour', 15, NULL) IS NULL, 'Client en avance ou course sans barème';

  INSERT INTO app.profiles (id, display_name) VALUES (a, 'A fictif'), (b, 'B fictif');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-89-a', 'Fictif A', 'verified'), (b, 'fictif-89-b', 'Fictif B', 'verified');
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  RESET ROLE;

  FOR c IN SELECT * FROM (VALUES ('Aéroport Nantes Atlantique', 60), ('Gare de Nantes', 15), ('12 rue de la Gare, 44400 Rezé', 15), ('Avenue de l''Aéroport, 44340 Bouguenais', 15)) AS v(address, free) LOOP
    ASSERT app.waiting_free(c.address) = c.free, format('%s : %s', c.address, app.waiting_free(c.address));
  END LOOP;

  -- c.ref : rendez-vous à t0 ; arrivée du chauffeur, retard annoncé et montée du client en minutes après t0
  FOR c IN SELECT * FROM (VALUES
    ('facturée',        'Départ fictif',              -5, NULL::int, 40, true,  2000),
    ('offerte',         'Départ fictif',              -5, NULL,      40, false, 0),
    ('sans choix',      'Départ fictif',              -5, NULL,      40, NULL,  NULL),
    ('rien à facturer', 'Départ fictif',              30, NULL,      40, true,  NULL),
    ('rien à facturer', 'Aéroport Nantes Atlantique', -5, NULL,      60, true,  NULL),
    ('retard annoncé',  'Départ fictif',              -5, 60,        80, true,  1000),
    ('retard annoncé',  'Aéroport Nantes Atlantique', -5, 40,       101, true,  1000)
  ) AS v(ref, address, arrived, delay, board, choice, billed) LOOP
    bk := gen_random_uuid(); pv := gen_random_uuid();
    SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
    INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, waiting_free_min, waiting_slice_cents, waiting_billed_cents)
    VALUES (bk, a, cl, 'own', 'draft', c.address, 'Arrivée fictive', now() + interval '1 hour', 0, 99999, 99999);
    INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, bk, 7000); UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
    PERFORM app.set_booking_status(bk, 'confirmed');
    INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at) VALUES (bk, a, b, 1500, now() + interval '30 minutes') RETURNING id INTO sh;
    PERFORM set_config('app.user_id', b::text, true); PERFORM app.accept_share(sh);
    PERFORM app.set_booking_status(bk, 'en_route'); PERFORM app.set_booking_status(bk, 'arrived');
    BEGIN PERFORM app.bill_waiting(bk, true); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Attente facturée avant la montée du client';
    PERFORM app.set_booking_status(bk, 'on_board');
    RESET ROLE;
    SELECT count(*) INTO n FROM app.bookings WHERE id = bk AND waiting_slice_cents = 1000 AND waiting_billed_cents IS NULL; ASSERT n = 1, 'Barème non figé à la création';
    UPDATE app.bookings SET waiting_slice_cents = 5000, waiting_free_min = 0 WHERE id = bk;
    SELECT count(*) INTO n FROM app.bookings WHERE id = bk AND waiting_slice_cents = 1000 AND waiting_free_min = app.waiting_free(c.address); ASSERT n = 1, 'Barème modifié après la réservation';
    -- On remet les heures réelles de la scène
    ALTER TABLE app.bookings DISABLE TRIGGER bookings_reschedule;
    UPDATE app.bookings SET pickup_at = t0, client_delay_until = t0 + c.delay * interval '1 minute' WHERE id = bk;
    ALTER TABLE app.bookings ENABLE TRIGGER bookings_reschedule;
    UPDATE app.booking_status_events SET at = t0 + c.arrived * interval '1 minute' WHERE booking_id = bk AND to_status = 'arrived';
    UPDATE app.booking_status_events SET at = t0 + c.board * interval '1 minute' WHERE booking_id = bk AND to_status = 'on_board';
    DELETE FROM app.notifications;

    SET LOCAL ROLE app_user;
    -- Le détenteur voit l'attente mais ne décide pas à la place de celui qui a attendu
    PERFORM set_config('app.user_id', a::text, true);
    SELECT count(*), max(mine_cents) INTO n, amt FROM app.ride_waiting(bk); ASSERT n = 1 AND (c.ref <> 'facturée' OR amt = 1326 - 1031), 'Attente invisible pour le détenteur';
    BEGIN PERFORM app.bill_waiting(bk, true); msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Le détenteur facture l''attente';
    PERFORM set_config('app.user_id', b::text, true);
    SELECT * INTO r FROM app.ride_waiting(bk);
    IF c.ref = 'facturée' THEN ASSERT r.minutes = 40 AND r.amount_cents = 2000 AND r.slice_cents = 1000 AND r.mine_cents = 7072 - 5495 AND r.billed_cents IS NULL, format('Attente : %s', r); END IF;
    IF c.ref = 'rien à facturer' THEN
      ASSERT r.minutes = c.board - greatest(c.arrived, 0) AND r.amount_cents = 0, format('Chauffeur en retard ou attente gratuite : %s', r);
      BEGIN PERFORM app.bill_waiting(bk, true); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Attente nulle facturée';
    ELSIF c.choice IS NOT NULL THEN
      PERFORM app.bill_waiting(bk, c.choice);
    END IF;
    PERFORM app.set_booking_status(bk, 'completed');
    BEGIN PERFORM app.bill_waiting(bk, true); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Attente facturée après la clôture';
    RESET ROLE;

    SELECT waiting_billed_cents, tracking_token INTO amt, tk FROM app.bookings WHERE id = bk; ASSERT amt IS NOT DISTINCT FROM c.billed::bigint, format('%s : %s', c.ref, amt);
    SELECT sum(e.amount_cents) INTO amt FROM app.ledger_entries e JOIN app.ledger_transactions x ON x.id = e.transaction_id WHERE x.booking_id = bk; ASSERT amt = 0, 'Registre déséquilibré';
    SELECT string_agg(ac.kind || ' ' || e.amount_cents, ', ' ORDER BY ac.kind::text) INTO t FROM app.ledger_entries e JOIN app.ledger_accounts ac ON ac.id = e.account_id
      JOIN app.ledger_transactions x ON x.id = e.transaction_id WHERE x.booking_id = bk;
    SELECT t || ' | ' || string_agg(title || ' ' || amount_cents, ', ' ORDER BY title) INTO t FROM app.documents WHERE booking_id = bk;
    IF c.ref = 'facturée' THEN
      ASSERT t = 'client_receivable 9000, driver_earnings -7072, platform_revenue -442, sharer_commission -1326, stripe_fees -160 | Facture de sous-traitance, attente comprise 7072, Facture de transport, attente de 20,00 € comprise 9000', format('%s', t);
      SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND title = 'Attente facturée' AND body LIKE '%20,00 €%'; ASSERT n = 1, 'Détenteur non prévenu';
      SELECT * INTO r FROM app.public_waiting(tk); ASSERT r.free_min = 15 AND r.slice_cents = 1000 AND r.billed_cents = 2000, format('Suivi client : %s', r);
    ELSIF c.ref <> 'retard annoncé' THEN
      ASSERT t = 'client_receivable 7000, driver_earnings -5495, platform_revenue -344, sharer_commission -1031, stripe_fees -130 | Facture de sous-traitance 5495, Facture de transport 7000', format('%s : %s', c.ref, t);
    END IF;
  END LOOP;

  -- Départ déplacé à l'aéroport : la durée gratuite suit, le prix de la tranche non
  UPDATE app.bookings SET pickup_address = 'Aéroport Nantes Atlantique' WHERE id = bk;
  SELECT count(*) INTO n FROM app.bookings WHERE id = bk AND waiting_free_min = 60 AND waiting_slice_cents = 1000; ASSERT n = 1, 'Durée gratuite après changement de départ';

  -- Course sans barème (ancienne, plateforme) : rien n'est proposé
  bk := gen_random_uuid(); pv := gen_random_uuid();
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, platform, platform_ref)
  VALUES (bk, a, cl, 'platform', 'draft', 'Départ fictif', 'Arrivée fictive', now() + interval '1 hour', 'transferz', 'FICTIF-89');
  SELECT count(*) INTO n FROM app.ride_waiting(bk); ASSERT n = 0, 'Barème sur une course de plateforme';
  BEGIN PERFORM app.public_waiting(tk); msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'app_user lit par jeton';
  PERFORM set_config('app.user_id', gen_random_uuid()::text, true);
  SELECT count(*) INTO n FROM app.bookings bb, LATERAL app.ride_waiting(bb.id); ASSERT n = 0, 'Attente d''une autre course visible';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
