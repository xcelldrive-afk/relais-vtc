-- Test : temps d'attente avant « client absent » : 60 min à l'aéroport, 45 min à la gare, 15 min ailleurs.
-- Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '87000000-0000-4000-8000-00000000000a';
  cl uuid := gen_random_uuid(); bk uuid; pv uuid; r record; c record; msg text; n int; tk text;
BEGIN
  -- Mêmes cas que packages/shared/src/money.test.ts
  FOR c IN SELECT * FROM (VALUES
    ('Aéroport Nantes Atlantique', 60), ('aeroport de Lyon', 60), ('Terminal 2E, Aéroport Paris-Charles-de-Gaulle', 60), ('Nantes Atlantique Airport, 44346 Bouguenais', 60),
    ('Gare de Nantes', 45), ('Gare Montparnasse (Paris)', 45), ('27 boulevard de Stalingrad, Gare de Nantes, 44000 Nantes', 45),
    ('12 rue de la Gare, 44400 Rezé', 15), ('Avenue de l''Aéroport, 44340 Bouguenais', 15), ('Hôtel Fictif Nantes Aéroport, Bouguenais', 15), ('12 quai de la Fosse, Nantes', 15), ('Garennes-sur-Eure', 15)
  ) AS v(address, minutes) LOOP
    ASSERT app.no_show_wait(c.address) = c.minutes, format('%s : %s min', c.address, app.no_show_wait(c.address));
  END LOOP;

  INSERT INTO app.profiles (id, display_name) VALUES (a, 'A fictif');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-87-a', 'Fictif A', 'verified');
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  FOR c IN SELECT * FROM (VALUES ('Aéroport Nantes Atlantique', 60), ('Gare de Nantes', 45), ('Place Royale, Nantes', 15)) AS v(address, minutes) LOOP
    bk := gen_random_uuid(); pv := gen_random_uuid();
    -- Le délai ne se choisit pas : une valeur envoyée par l'appli est ignorée.
    INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at, no_show_wait_min)
    VALUES (bk, a, cl, 'own', 'draft', c.address, 'Arrivée fictive', now() + interval '2 hours', 0);
    INSERT INTO app.price_versions (id, booking_id, total_cents) VALUES (pv, bk, 7000); UPDATE app.bookings SET price_version_id = pv WHERE id = bk;
    PERFORM app.set_booking_status(bk, 'confirmed'); PERFORM app.set_booking_status(bk, 'accepted'); PERFORM app.set_booking_status(bk, 'en_route'); PERFORM app.set_booking_status(bk, 'arrived');
    SELECT * INTO r FROM app.no_show_from(bk); ASSERT r.wait_min = c.minutes AND r.from_at = now() + interval '2 hours' + c.minutes * interval '1 minute', format('%s : %s', c.address, r);
    SELECT tracking_token INTO tk FROM app.bookings WHERE id = bk;
    RESET ROLE;
    ASSERT app.public_no_show_wait(tk) = c.minutes, 'Suivi : délai absent';
    ALTER TABLE app.bookings DISABLE TRIGGER bookings_reschedule;
    -- Une minute trop tôt : refus ; délai écoulé : accepté
    UPDATE app.bookings SET pickup_at = now() - (c.minutes - 1) * interval '1 minute' WHERE id = bk;
    SET LOCAL ROLE app_user;
    BEGIN PERFORM app.set_booking_status(bk, 'no_show'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0086' THEN msg := 'refus'; END;
    ASSERT msg = 'refus', c.address || ' : absent déclaré trop tôt';
    RESET ROLE; UPDATE app.bookings SET pickup_at = now() - c.minutes * interval '1 minute' WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER bookings_reschedule; SET LOCAL ROLE app_user;
    PERFORM app.set_booking_status(bk, 'no_show');
    SELECT count(*) INTO n FROM app.documents WHERE booking_id = bk; ASSERT n = 1, 'Facture absente après le délai';
  END LOOP;

  -- Départ modifié : le délai suit le nouveau lieu ; il ne se modifie pas directement
  bk := gen_random_uuid();
  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, dropoff_address, pickup_at) VALUES (bk, a, cl, 'own', 'draft', 'Place Royale, Nantes', 'Arrivée fictive', now() + interval '1 day');
  UPDATE app.bookings SET pickup_address = 'Gare de Nantes' WHERE id = bk;
  RESET ROLE; UPDATE app.bookings SET no_show_wait_min = 0 WHERE id = bk;
  SELECT no_show_wait_min INTO n FROM app.bookings WHERE id = bk; ASSERT n = 45, format('Délai après modification : %s', n);

  -- Course sans règle des 75 % (ancienne, plateforme) : l'heure du rendez-vous suffit, comme avant
  ALTER TABLE app.bookings DISABLE TRIGGER bookings_no_show_fixed; UPDATE app.bookings SET no_show_bp = NULL, no_show_wait_min = NULL WHERE id = bk;
  SELECT wait_min INTO n FROM app.no_show_from(bk); ASSERT n = 0, 'Ancienne course : délai ajouté';
  -- Course créée entre 0086 et 0087 : délai calculé d'après le lieu
  UPDATE app.bookings SET no_show_bp = 7500 WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER bookings_no_show_fixed;
  SELECT wait_min INTO n FROM app.no_show_from(bk); ASSERT n = 45, 'Course récente sans délai';
  -- Un autre chauffeur ne lit rien
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', gen_random_uuid()::text, true);
  SELECT count(*) INTO n FROM app.no_show_from(bk); ASSERT n = 0, 'Course d''un autre visible';
  BEGIN PERFORM app.public_no_show_wait('x'); msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'app_user lit par jeton';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
