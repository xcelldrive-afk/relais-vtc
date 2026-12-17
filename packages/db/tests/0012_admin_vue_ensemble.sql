-- Test : vue d'ensemble XCELL et changement de lien public (données fictives).
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  c uuid := '33333333-3333-3333-3333-333333333333';
  d uuid := '44444444-4444-4444-4444-444444444444';
  x uuid := '55555555-5555-5555-5555-555555555555';
  cl uuid := gen_random_uuid(); bk uuid; sh uuid; st text;
  m date := (now() AT TIME ZONE 'Europe/Paris')::date;
  t0 timestamptz := date_trunc('month', now() AT TIME ZONE 'Europe/Paris') AT TIME ZONE 'Europe/Paris' + interval '1 hour';
  r record; n int; t text; failed boolean;
  base_pending int; base_verified int; base_rides int; base_completed int; base_revenue bigint; base_shared int; base_platform bigint;
BEGIN
  -- Base existante (branche de test) : on mesure les écarts.
  INSERT INTO app.profiles (id, display_name, role) VALUES (x, 'Admin (test)', 'admin');
  PERFORM set_config('app.user_id', x::text, true);
  SELECT * INTO r FROM app.admin_overview(m);
  base_pending := r.drivers_pending; base_verified := r.drivers_verified; base_rides := r.rides; base_completed := r.rides_completed;
  base_revenue := r.revenue_cents; base_shared := r.shared_completed; base_platform := r.platform_cents;

  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver'), (c, 'C (test)', 'driver'), (d, 'D (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES
    (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified'), (c, 'test-c', 'Société C', 'pending'), (d, 'test-d', 'Société D', 'suspended');
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');

  -- Trois courses de A ce mois-ci : une terminée seul (100 €), une partagée à B terminée (70 €, 15 %), une confirmée ; une annulée.
  FOR n IN 1..4 LOOP
    bk := gen_random_uuid();
    INSERT INTO app.bookings (id, owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
    VALUES (bk, a, cl, 'draft', 'Gare', 'Aéroport', t0 + n * interval '1 hour');
    INSERT INTO app.price_versions (booking_id, total_cents, created_by) VALUES (bk, CASE n WHEN 1 THEN 10000 WHEN 2 THEN 7000 ELSE 5000 END, a);
    UPDATE app.bookings SET price_version_id = (SELECT id FROM app.price_versions WHERE booking_id = bk) WHERE id = bk;
    UPDATE app.bookings SET status = 'confirmed' WHERE id = bk;
    IF n = 2 THEN
      INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk, a, b, 1500) RETURNING id INTO sh;
      PERFORM set_config('app.user_id', b::text, true);
      PERFORM app.accept_share(sh);
    END IF;
    IF n <= 2 THEN
      IF n = 1 THEN UPDATE app.bookings SET status = 'accepted', assigned_driver_id = a WHERE id = bk; END IF;
      FOREACH st IN ARRAY ARRAY['en_route', 'arrived', 'on_board', 'completed'] LOOP
        UPDATE app.bookings SET status = st::app.booking_status WHERE id = bk;
      END LOOP;
    ELSIF n = 4 THEN
      UPDATE app.bookings SET status = 'cancelled' WHERE id = bk;
    END IF;
  END LOOP;

  -- 1. Vue d'ensemble (admin) : écarts attendus
  PERFORM set_config('app.user_id', x::text, true);
  SET LOCAL ROLE app_user;
  SELECT * INTO r FROM app.admin_overview(m);
  ASSERT r.drivers_pending = base_pending + 1 AND r.drivers_verified = base_verified + 2, format('Chauffeurs : %s', r);
  ASSERT r.rides = base_rides + 3 AND r.rides_completed = base_completed + 2, format('Courses : %s', r);
  ASSERT r.revenue_cents = base_revenue + 17000, format('Chiffre : %s', r.revenue_cents);
  ASSERT r.shared_completed = base_shared + 1 AND r.platform_cents = base_platform + 344, format('Partage : %s / %s', r.shared_completed, r.platform_cents);

  -- 2. Un chauffeur n'a pas accès
  PERFORM set_config('app.user_id', a::text, true);
  failed := false;
  BEGIN PERFORM app.admin_overview(m); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Vue d''ensemble ouverte à un chauffeur';
  failed := false;
  BEGIN PERFORM app.admin_set_driver_slug(a, 'mon-lien'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Un chauffeur change son lien par la fonction admin';

  -- 3. Changement de lien : refus clairs
  PERFORM set_config('app.user_id', x::text, true);
  failed := false;
  BEGIN PERFORM app.admin_set_driver_slug(a, 'espace'); EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Lien réservé accepté';
  failed := false;
  BEGIN PERFORM app.admin_set_driver_slug(a, 'test-b'); EXCEPTION WHEN unique_violation THEN failed := true; END;
  ASSERT failed, 'Lien d''un autre chauffeur accepté';
  failed := false;
  BEGIN PERFORM app.admin_set_driver_slug(a, 'Pas Valide!'); EXCEPTION WHEN invalid_parameter_value THEN failed := true; END;
  ASSERT failed, 'Lien mal formé accepté';

  -- 4. Changement : ancien lien redirigé, chauffeur prévenu, journal
  t := app.admin_set_driver_slug(a, ' XCELL-Nantes ');
  ASSERT t = 'xcell-nantes', format('Nouveau lien : %s', t);
  RESET ROLE;
  SELECT slug INTO t FROM app.public_slug_redirect('test-a'); ASSERT t = 'xcell-nantes', format('Redirection : %s', t);
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND kind = 'account_update' AND body LIKE '%/xcell-nantes%/test-a%';
  ASSERT n = 1, 'Chauffeur non prévenu';
  SELECT count(*) INTO n FROM app.audit_logs WHERE action = 'driver.slug' AND entity_id = a; ASSERT n = 1, 'Journal absent';

  -- 5. L'ancien lien de A reste à A : B ne peut pas le prendre ; A peut le reprendre
  SET LOCAL ROLE app_user;
  failed := false;
  BEGIN PERFORM app.admin_set_driver_slug(b, 'test-a'); EXCEPTION WHEN unique_violation THEN failed := true; END;
  ASSERT failed, 'Ancien lien de A donné à B';
  t := app.admin_set_driver_slug(a, 'test-a');
  ASSERT t = 'test-a', 'A ne reprend pas son ancien lien';
  RESET ROLE;
  SELECT count(*) INTO n FROM app.public_slug_redirect('test-a'); ASSERT n = 0, 'Le lien actuel redirige encore';
  SELECT slug INTO t FROM app.public_slug_redirect('xcell-nantes'); ASSERT t = 'test-a', format('Redirection inverse : %s', t);

  -- 6. Chauffeur non vérifié : pas de redirection ; la liste donne le lien
  UPDATE app.drivers SET status = 'suspended' WHERE id = a;
  SELECT count(*) INTO n FROM app.public_slug_redirect('xcell-nantes'); ASSERT n = 0, 'Redirection vers un chauffeur suspendu';
  SET LOCAL ROLE app_user;
  SELECT slug INTO t FROM app.admin_list_drivers(NULL) WHERE id = b; ASSERT t = 'test-b', format('Liste : %s', t);
  failed := false;
  BEGIN PERFORM app.public_slug_redirect('x'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user lit les redirections';
  RESET ROLE;

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
