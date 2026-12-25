-- Test : client absent, 75 % du prix prévu est dû et réparti comme une course (données fictives, tout est annulé).
-- Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '86000000-0000-4000-8000-00000000000a';  -- détenteur
  b uuid := '86000000-0000-4000-8000-00000000000b';  -- collègue
  cl uuid := gen_random_uuid(); shd uuid := gen_random_uuid(); own uuid := gen_random_uuid(); old uuid := gen_random_uuid();
  zer uuid := gen_random_uuid(); fut uuid := gen_random_uuid(); plat uuid := gen_random_uuid();
  bk uuid; pv uuid; sh uuid; r record; n int; t text; amt bigint; msg text;
BEGIN
  INSERT INTO app.profiles (id, display_name) VALUES (a, 'A fictif'), (b, 'B fictif');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-86-a', 'Fictif A', 'verified'), (b, 'fictif-86-b', 'Fictif B', 'verified');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  FOREACH bk IN ARRAY ARRAY[shd, own, old, zer, fut, plat] LOOP
    -- Le taux ne se choisit pas : une valeur envoyée par l'appli est ignorée.
    INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, no_show_bp, platform, platform_ref)
    VALUES (bk, a, cl, CASE WHEN bk = plat THEN 'platform' ELSE 'own' END::app.booking_source, 'draft', 'Départ fictif', 'Arrivée fictive',
            now() + interval '3 hours', 10000, CASE WHEN bk = plat THEN 'transferz'::app.ride_platform END, CASE WHEN bk = plat THEN 'FICTIF-86' END);
    pv := gen_random_uuid();
    INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, bk, 7000);
    UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
    PERFORM app.set_booking_status(bk, 'confirmed');
  END LOOP;
  SELECT count(*) INTO n FROM app.bookings WHERE id IN (shd, own, old, zer, fut) AND no_show_bp = 7500; ASSERT n = 5, 'Taux de 75 % non figé';
  SELECT count(*) INTO n FROM app.bookings WHERE id = plat AND no_show_bp IS NULL; ASSERT n = 1, 'Une plateforme applique ses propres règles';
  RESET ROLE;
  UPDATE app.bookings SET no_show_bp = 5000 WHERE id = shd;
  SELECT no_show_bp INTO n FROM app.bookings WHERE id = shd; ASSERT n = 7500, 'Le taux a changé après la réservation';
  -- Course d'avant la règle : aucun taux
  ALTER TABLE app.bookings DISABLE TRIGGER bookings_no_show_fixed; UPDATE app.bookings SET no_show_bp = NULL WHERE id = old; ALTER TABLE app.bookings ENABLE TRIGGER bookings_no_show_fixed;

  -- Course partagée à 15 %, et une autre à 0 %
  SET LOCAL ROLE app_user;
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at) VALUES (shd, a, b, 1500, now() + interval '1 hour') RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true); PERFORM app.accept_share(sh);
  SELECT * INTO r FROM app.no_show_terms(shd); ASSERT r.bp = 7500 AND r.mine_cents = 4117 AND r.due_cents IS NULL, format('Collègue : %s', r);
  PERFORM set_config('app.user_id', a::text, true);
  SELECT * INTO r FROM app.no_show_terms(shd); ASSERT r.mine_cents = 772 AND r.due_cents = 5250, format('Détenteur : %s', r);
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at) VALUES (zer, a, b, 0, now() + interval '1 hour') RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true); PERFORM app.accept_share(sh);

  -- Avant l'heure du rendez-vous, on ne peut pas déclarer le client absent
  PERFORM app.set_booking_status(shd, 'en_route'); PERFORM app.set_booking_status(shd, 'arrived');
  BEGIN PERFORM app.set_booking_status(shd, 'no_show'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0086' THEN msg := 'refus'; END;
  ASSERT msg = 'refus', 'Client absent déclaré avant l''heure';
  PERFORM app.set_booking_status(zer, 'en_route'); PERFORM app.set_booking_status(zer, 'arrived');
  PERFORM set_config('app.user_id', a::text, true);
  FOREACH bk IN ARRAY ARRAY[own, old, plat] LOOP
    PERFORM app.set_booking_status(bk, 'accepted'); PERFORM app.set_booking_status(bk, 'en_route'); PERFORM app.set_booking_status(bk, 'arrived');
  END LOOP;
  RESET ROLE;
  ALTER TABLE app.bookings DISABLE TRIGGER bookings_reschedule; UPDATE app.bookings SET pickup_at = now() - interval '20 minutes' WHERE id IN (shd, own, old, zer, plat); ALTER TABLE app.bookings ENABLE TRIGGER bookings_reschedule;

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.set_booking_status(shd, 'no_show'); PERFORM app.set_booking_status(zer, 'no_show');
  PERFORM set_config('app.user_id', a::text, true);
  PERFORM app.set_booking_status(own, 'no_show'); PERFORM app.set_booking_status(old, 'no_show'); PERFORM app.set_booking_status(plat, 'no_show');
  RESET ROLE;

  -- 70 € prévus : 52,50 € dus = 1,04 Stripe + 2,57 plateforme + 7,72 partageur + 41,17 chauffeur
  SELECT string_agg(ac.kind || ' ' || e.amount_cents, ', ' ORDER BY ac.kind::text) INTO t FROM app.ledger_entries e JOIN app.ledger_accounts ac ON ac.id = e.account_id
    JOIN app.ledger_transactions tx ON tx.id = e.transaction_id WHERE tx.booking_id = shd AND tx.test_mode;
  ASSERT t = 'client_receivable 5250, driver_earnings -4117, platform_revenue -257, sharer_commission -772, stripe_fees -104', format('Registre : %s', t);
  SELECT string_agg(title || ' ' || amount_cents, ', ' ORDER BY title) INTO t FROM app.documents WHERE booking_id = shd;
  ASSERT t = 'Facture client absent (75 % du prix prévu) 5250, Facture de sous-traitance, client absent (75 % du prix prévu) 4117', format('Factures : %s', t);
  SELECT -sum(e.amount_cents) INTO amt FROM app.ledger_entries e JOIN app.ledger_transactions tx ON tx.id = e.transaction_id JOIN app.ledger_accounts ac ON ac.id = e.account_id WHERE tx.booking_id = own AND ac.owner_id = a;
  ASSERT amt = 5146, format('Sans partage : %s', amt);
  SELECT count(*) INTO n FROM app.documents WHERE booking_id = own; ASSERT n = 1, 'Sans partage : une seule facture';
  SELECT -sum(e.amount_cents) INTO amt FROM app.ledger_entries e JOIN app.ledger_transactions tx ON tx.id = e.transaction_id JOIN app.ledger_accounts ac ON ac.id = e.account_id WHERE tx.booking_id = zer AND ac.owner_id = b;
  ASSERT amt = 4889, format('Partage à 0 %% : %s', amt);
  -- Ancienne course et plateforme : rien
  SELECT count(*) INTO n FROM app.ledger_transactions WHERE booking_id IN (old, plat); ASSERT n = 0, 'Montant compté sans règle';
  SELECT count(*) INTO n FROM app.documents WHERE booking_id IN (old, plat); ASSERT n = 0, 'Facture sans règle';
  -- Rejouer la clôture ne double rien
  PERFORM app.close_ride(shd); SELECT count(*) INTO n FROM app.ledger_transactions WHERE booking_id = shd; ASSERT n = 1, 'Répartition en double';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND title = 'Client absent' AND position('75 % du prix comptés' IN body) > 0; ASSERT n = 2, format('Détenteur prévenu %s fois', n);

  -- Le client lit la règle avec son lien, pas l'appli chauffeur
  ASSERT app.public_no_show_bp((SELECT tracking_token FROM app.bookings WHERE id = shd)) = 7500, 'Suivi : règle absente';
  INSERT INTO app.quotes (booking_id, created_by, token_hash, expires_at) VALUES (own, a, public.digest('jeton-fictif-86', 'sha256'), now() + interval '1 hour');
  ASSERT app.public_no_show_bp('jeton-fictif-86') = 7500 AND app.public_no_show_bp('inconnu') IS NULL, 'Devis : règle absente';
  SET LOCAL ROLE app_user;
  BEGIN PERFORM app.public_no_show_bp('x'); msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'app_user lit par jeton';
  BEGIN PERFORM app.booking_due_cents(shd); msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'app_user lit le montant dû';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
