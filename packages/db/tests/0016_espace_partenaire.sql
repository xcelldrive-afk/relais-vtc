DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  cl uuid := gen_random_uuid(); pa uuid; pb uuid; bk uuid; tok text; tok2 text; r record; n int; failed boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name, phone) VALUES (cl, a, 'Client fictif', '+33600000009');
  INSERT INTO app.partners (owner_driver_id, name, kind, commission_bp) VALUES (a, 'Hôtel du Port (test)', 'hotel', 1200) RETURNING id INTO pa;
  INSERT INTO app.partners (owner_driver_id, name) VALUES (b, 'Camping B (test)') RETURNING id INTO pb;

  -- Trois courses de A apportées par l'hôtel : décembre confirmée, décembre annulée, janvier confirmée
  FOR n IN 1..3 LOOP
    INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at, partner_id)
    VALUES (a, cl, 'draft', 'Gare', 'Aéroport', CASE n WHEN 3 THEN '2027-01-05T09:00:00Z'::timestamptz ELSE '2026-12-20T09:00:00Z'::timestamptz END, pa)
    RETURNING id INTO bk;
    INSERT INTO app.price_versions (booking_id, total_cents, created_by) VALUES (bk, 5000 * n, a);
    UPDATE app.bookings SET price_version_id = (SELECT id FROM app.price_versions WHERE booking_id = bk), status = 'confirmed' WHERE id = bk;
    IF n = 2 THEN UPDATE app.bookings SET status = 'cancelled' WHERE id = bk; END IF;
  END LOOP;

  -- 1. Fermé par défaut ; le chauffeur ouvre l'espace de son partenaire, pas celui d'un autre
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  SELECT count(*) INTO n FROM app.partners WHERE id = pa AND portal_token IS NULL; ASSERT n = 1, 'Ouvert par défaut';
  tok := app.partner_portal_set(pa, true);
  ASSERT tok ~ '^[A-Za-z0-9_-]{24}$', 'Jeton mal formé';
  failed := false;
  BEGIN PERFORM app.partner_portal_set(pb, true); EXCEPTION WHEN no_data_found THEN failed := true; END;
  ASSERT failed, 'Espace d''un partenaire d''un autre chauffeur ouvert';
  failed := false;
  BEGIN UPDATE app.partners SET portal_token = 'aaaaaaaaaaaaaaaaaaaaaaaa' WHERE id = pa; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Jeton écrit directement';
  failed := false;
  BEGIN PERFORM * FROM app.public_partner_portal(tok); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user lit l''espace public';
  RESET ROLE;

  -- 2. Ce que voit le partenaire (jamais de nom ni de téléphone de client : les colonnes n'existent pas)
  SELECT * INTO r FROM app.public_partner_portal(tok);
  ASSERT r.partner_name = 'Hôtel du Port (test)' AND r.commission_bp = 1200 AND r.driver_company = 'Société A' AND r.driver_slug = 'test-a' AND r.driver_verified,
    format('En-tête : %s', r);
  SELECT count(*) INTO n FROM app.public_partner_portal_rides(tok, '2026-12-01'); ASSERT n = 1, format('Décembre : %s courses (annulée exclue)', n);
  SELECT * INTO r FROM app.public_partner_portal_rides(tok, '2026-12-01');
  ASSERT r.total_cents = 5000 AND r.commission_bp = 1200 AND r.status = 'confirmed', format('Course : %s', r);
  SELECT count(*) INTO n FROM app.public_partner_portal_rides(tok, '2027-01-01'); ASSERT n = 1, 'Janvier';
  SELECT count(*) INTO n FROM app.public_partner_portal_rides('inconnu-inconnu-inconnu1', '2026-12-01'); ASSERT n = 0, 'Jeton inconnu';

  -- 3. Renouveler : l'ancien lien ne marche plus ; partenaire désactivé : plus rien ; fermer : jeton effacé, journal
  PERFORM set_config('app.user_id', a::text, true);
  SET LOCAL ROLE app_user;
  tok2 := app.partner_portal_set(pa, true);
  RESET ROLE;
  ASSERT tok2 <> tok, 'Jeton identique';
  SELECT count(*) INTO n FROM app.public_partner_portal(tok); ASSERT n = 0, 'Ancien lien encore valable';
  UPDATE app.partners SET active = false WHERE id = pa;
  SELECT count(*) INTO n FROM app.public_partner_portal(tok2); ASSERT n = 0, 'Partenaire désactivé visible';
  SELECT count(*) INTO n FROM app.public_partner_portal_rides(tok2, '2026-12-01'); ASSERT n = 0, 'Courses d''un partenaire désactivé';
  UPDATE app.partners SET active = true WHERE id = pa;
  SET LOCAL ROLE app_user;
  ASSERT app.partner_portal_set(pa, false) IS NULL, 'Fermeture';
  RESET ROLE;
  SELECT count(*) INTO n FROM app.public_partner_portal(tok2); ASSERT n = 0, 'Lien fermé encore valable';
  SELECT count(*) INTO n FROM app.audit_logs WHERE entity_id = pa AND action IN ('partner.portal_opened', 'partner.portal_closed'); ASSERT n = 3, format('Journal : %s', n);

  failed := false;
  BEGIN UPDATE app.drivers SET slug = 'partenaire' WHERE id = a; EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Lien « partenaire » accepté';

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
