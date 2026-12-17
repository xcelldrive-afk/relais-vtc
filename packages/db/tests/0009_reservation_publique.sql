-- Test : page de réservation publique (données fictives).
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  p uuid := '22222222-2222-2222-2222-222222222222';
  req jsonb; r record; n int; failed boolean; t text; bk uuid;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (p, 'P (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, city, status) VALUES (a, 'test-a', 'Société A', 'Nantes', 'verified'), (p, 'test-p', 'Société P', 'Nantes', 'pending');
  INSERT INTO app.driver_tariffs (driver_id, base_cents, per_km_cents, per_min_cents, minimum_cents) VALUES (a, 1000, 150, 30, 2500), (p, 1000, 150, 30, 2500);
  INSERT INTO app.driver_options (driver_id, kind, price_cents, available) VALUES (a, 'child_seat', 0, true), (a, 'booster', 500, false);
  INSERT INTO app.vehicles (driver_id, make, model, category, seats) VALUES (a, 'Peugeot', '508', 'berline', 4);

  -- 1. Profil public : seulement un chauffeur vérifié avec une grille
  SELECT * INTO r FROM app.public_driver('TEST-A');
  ASSERT r.company_name = 'Société A' AND r.vehicle_label = 'Peugeot 508' AND (r.tariff->>'minimumCents')::int = 2500, format('Profil : %s', r);
  ASSERT r.options = '{"child_seat": 0}'::jsonb, format('Options proposées : %s', r.options);
  SELECT count(*) INTO n FROM app.public_driver('test-p'); ASSERT n = 0, 'Chauffeur non vérifié visible';
  SELECT count(*) INTO n FROM app.public_driver('inconnu'); ASSERT n = 0, 'Lien inconnu : une ligne';

  -- 2. Demande : course brouillon, prix figé, client créé, chauffeur prévenu
  req := jsonb_build_object('slug', 'test-a', 'clientName', 'Mme Fictive', 'phone', '+33600000009', 'email', 'fictive@example.com',
    'pickupLabel', 'Gare de Nantes', 'pickupLon', -1.5418, 'pickupLat', 47.2173, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.6078, 'dropoffLat', 47.1532,
    'pickupAt', now() + interval '2 days', 'passengers', 2, 'luggage', 3, 'options', '{"child_seat": 1}'::jsonb, 'message', 'Vol AF 123',
    'totalCents', 4200, 'distanceM', 11309, 'durationS', 1085, 'breakdown', '{"lines": []}'::jsonb);
  SELECT * INTO r FROM app.public_booking_request(req);
  bk := r.booking_id;
  ASSERT r.reference LIKE 'RV-%', format('Référence : %s', r.reference);
  SELECT count(*) INTO n FROM app.bookings b JOIN app.price_versions v ON v.id = b.price_version_id
   WHERE b.id = bk AND b.status = 'draft' AND b.source = 'own' AND b.owner_driver_id = a AND b.client_message = 'Vol AF 123'
     AND v.total_cents = 4200 AND b.passengers = 2 AND b.luggage = 3;
  ASSERT n = 1, 'Course brouillon mal enregistrée';
  SELECT count(*) INTO n FROM app.booking_options WHERE booking_id = bk AND kind = 'child_seat' AND quantity = 1; ASSERT n = 1, 'Option absente';
  SELECT title || ' | ' || body INTO t FROM app.notifications WHERE recipient_id = a AND kind = 'booking_request';
  ASSERT t LIKE 'Nouvelle demande de réservation | Mme Fictive · % à % · 42,00 €', format('Notification : %s', t);

  -- 3. Même téléphone : même client, pas de doublon
  PERFORM app.public_booking_request(req);
  SELECT count(*) INTO n FROM app.clients WHERE owner_driver_id = a AND phone = '+33600000009'; ASSERT n = 1, format('%s clients au lieu de 1', n);

  -- 4. Refus : option non proposée, délai trop court, chauffeur non vérifié, téléphone invalide
  failed := false;
  BEGIN PERFORM app.public_booking_request(req || '{"options": {"booster": 1}}'::jsonb); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Option non proposée acceptée';
  failed := false;
  BEGIN PERFORM app.public_booking_request(req || jsonb_build_object('pickupAt', now() + interval '30 minutes')); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Prise en charge dans 30 min acceptée';
  failed := false;
  BEGIN PERFORM app.public_booking_request(req || '{"slug": "test-p"}'::jsonb); EXCEPTION WHEN no_data_found THEN failed := true; END;
  ASSERT failed, 'Demande à un chauffeur non vérifié acceptée';
  failed := false;
  BEGIN PERFORM app.public_booking_request(req || '{"phone": "0600"}'::jsonb); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Téléphone invalide accepté';

  -- 5. Anti-abus : la 6e demande en 24 h est refusée
  PERFORM app.public_booking_request(req);
  PERFORM app.public_booking_request(req);
  PERFORM app.public_booking_request(req);
  failed := false;
  BEGIN PERFORM app.public_booking_request(req); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, '6e demande en 24 h acceptée';

  -- 6. Navigateur ou chauffeur : pas d'accès direct ; liens réservés interdits
  SET LOCAL ROLE app_user;
  failed := false;
  BEGIN PERFORM app.public_booking_request(req); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user peut créer une demande publique';
  RESET ROLE;
  failed := false;
  BEGIN UPDATE app.drivers SET slug = 'espace' WHERE id = a; EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Lien réservé accepté';

  RAISE EXCEPTION 'TESTS_OK';
END
$test$;
