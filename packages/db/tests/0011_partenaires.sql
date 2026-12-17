-- Test : partenaires apporteurs (données fictives).
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  pa uuid; pa2 uuid; pb uuid; code_a text; code_b text; code_off text;
  cl uuid := gen_random_uuid(); bk uuid := gen_random_uuid(); pv uuid := gen_random_uuid();
  req jsonb; r record; n int; t text; failed boolean; bp int;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, city, status) VALUES (a, 'test-a', 'Société A', 'Nantes', 'verified'), (b, 'test-b', 'Société B', 'Nantes', 'verified');
  INSERT INTO app.driver_tariffs (driver_id, base_cents, per_km_cents, per_min_cents, minimum_cents) VALUES (a, 1000, 150, 30, 2500);

  -- 1. Création sous RLS ; code par défaut ; B ne voit pas les partenaires de A
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.partners (owner_driver_id, name, kind) VALUES (a, 'Hôtel Fictif', 'hotel') RETURNING id, code, commission_bp INTO pa, code_a, bp;
  ASSERT code_a ~ '^[a-z0-9]{8}$' AND bp = 1000, format('Code %s, commission %s', code_a, bp);
  INSERT INTO app.partners (owner_driver_id, name, kind, commission_bp, active) VALUES (a, 'Ancien partenaire', 'restaurant', 800, false) RETURNING id, code INTO pa2, code_off;
  failed := false;
  BEGIN UPDATE app.partners SET code = 'aaaaaaaa' WHERE id = pa; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Le code est modifiable';
  failed := false;
  BEGIN INSERT INTO app.partners (owner_driver_id, name) VALUES (b, 'Usurpé'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Partenaire créé pour un autre chauffeur';
  failed := false;
  BEGIN INSERT INTO app.partners (owner_driver_id, name, commission_bp) VALUES (a, 'Trop cher', 2000); EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Commission de 20 % acceptée';

  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.partners WHERE owner_driver_id = a; ASSERT n = 0, 'B voit les partenaires de A';
  INSERT INTO app.partners (owner_driver_id, name) VALUES (b, 'Partenaire de B') RETURNING id, code INTO pb, code_b;
  UPDATE app.partners SET name = 'Piraté' WHERE id = pa; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'B modifie un partenaire de A';

  -- 2. Rattachement à une course : commission figée ; partenaire d'un autre ou inactif refusé
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at)
  VALUES (bk, a, cl, 'own', 'draft', 'Gare', 'Aéroport', now() + interval '2 days');
  INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, bk, 7000);
  UPDATE app.bookings SET price_version_id = pv, partner_id = pa WHERE id = bk;
  SELECT partner_commission_bp INTO bp FROM app.bookings WHERE id = bk; ASSERT bp = 1000, format('Commission figée : %s', bp);
  UPDATE app.partners SET commission_bp = 1500 WHERE id = pa;
  SELECT partner_commission_bp INTO bp FROM app.bookings WHERE id = bk; ASSERT bp = 1000, 'La commission de la course a suivi la grille';
  failed := false;
  BEGIN UPDATE app.bookings SET partner_id = pb WHERE id = bk; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Partenaire d''un autre chauffeur accepté';
  failed := false;
  BEGIN UPDATE app.bookings SET partner_id = pa2 WHERE id = bk; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Partenaire désactivé accepté';
  failed := false;
  BEGIN UPDATE app.bookings SET partner_commission_bp = 500 WHERE id = bk; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Commission de la course modifiable directement';
  UPDATE app.bookings SET partner_id = NULL WHERE id = bk;
  SELECT partner_commission_bp INTO bp FROM app.bookings WHERE id = bk; ASSERT bp IS NULL, 'Commission restée sans partenaire';
  UPDATE app.bookings SET partner_id = pa WHERE id = bk;
  SELECT partner_commission_bp INTO bp FROM app.bookings WHERE id = bk; ASSERT bp = 1500, format('Nouvelle commission : %s', bp);

  -- 3. Course close : le partenaire ne change plus
  PERFORM app.set_booking_status(bk, 'confirmed');
  PERFORM app.set_booking_status(bk, 'cancelled');
  failed := false;
  BEGIN UPDATE app.bookings SET partner_id = NULL WHERE id = bk; EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Partenaire changé sur une course annulée';
  RESET ROLE;

  -- 4. Page publique : nom du partenaire, demande rattachée, notification « via »
  SELECT name INTO t FROM app.public_partner('TEST-A', upper(code_a)); ASSERT t = 'Hôtel Fictif', format('Partenaire public : %s', t);
  SELECT count(*) INTO n FROM app.public_partner('test-a', code_b); ASSERT n = 0, 'Code d''un autre chauffeur affiché';
  SELECT count(*) INTO n FROM app.public_partner('test-a', code_off); ASSERT n = 0, 'Partenaire désactivé affiché';
  req := jsonb_build_object('slug', 'test-a', 'clientName', 'Mme Fictive', 'phone', '+33600000009',
    'pickupLabel', 'Gare de Nantes', 'pickupLon', -1.5418, 'pickupLat', 47.2173, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.6078, 'dropoffLat', 47.1532,
    'pickupAt', now() + interval '2 days', 'passengers', 1, 'luggage', 1, 'totalCents', 4200, 'distanceM', 11309, 'durationS', 1085,
    'partnerCode', code_a);
  SELECT * INTO r FROM app.public_booking_request(req);
  SELECT count(*) INTO n FROM app.bookings WHERE id = r.booking_id AND partner_id = pa AND partner_commission_bp = 1500;
  ASSERT n = 1, 'Demande non rattachée au partenaire';
  SELECT body INTO t FROM app.notifications WHERE recipient_id = a AND kind = 'booking_request' ORDER BY created_at DESC LIMIT 1;
  ASSERT t LIKE '% · via Hôtel Fictif', format('Notification : %s', t);

  -- 5. Code d'un autre chauffeur, inactif ou inconnu : demande acceptée, sans partenaire
  SELECT * INTO r FROM app.public_booking_request(req || jsonb_build_object('partnerCode', code_b, 'phone', '+33600000010'));
  SELECT count(*) INTO n FROM app.bookings WHERE id = r.booking_id AND partner_id IS NULL; ASSERT n = 1, 'Attribution croisée';
  SELECT * INTO r FROM app.public_booking_request(req || jsonb_build_object('partnerCode', code_off, 'phone', '+33600000011'));
  SELECT count(*) INTO n FROM app.bookings WHERE id = r.booking_id AND partner_id IS NULL; ASSERT n = 1, 'Partenaire inactif rattaché';
  SELECT * INTO r FROM app.public_booking_request(req - 'partnerCode' || jsonb_build_object('phone', '+33600000012'));
  SELECT count(*) INTO n FROM app.bookings WHERE id = r.booking_id AND partner_id IS NULL; ASSERT n = 1, 'Partenaire sans code';

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
