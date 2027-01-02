-- Test : étapes pour être réservable. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1080000-0000-4000-8000-00000000000a'; adm uuid := 'a1080000-0000-4000-8000-00000000000d'; s text[]; msg text;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver'), (adm, 'Admin fictif', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status, city, listed) VALUES (a, 'fictif-108-a', 'Fictif A', 'pending', ' ', true);
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  ASSERT app.my_ready_steps() = '{}', format('Départ : %s', app.my_ready_steps());
  BEGIN PERFORM app.ready_steps(a); msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Étapes d''un autre lisibles';
  BEGIN PERFORM app.admin_ready_steps(); msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Liste ouverte au chauffeur';
  PERFORM app.submit_driver_intro('Chauffeur fictif depuis dix ans, je connais bien la région.');
  ASSERT app.my_ready_steps() = ARRAY['intro-review'], 'En relecture';
  RESET ROLE;
  INSERT INTO app.driver_tariffs (driver_id, base_cents, per_km_cents, minimum_cents) VALUES (a, 500, 200, 2000);
  INSERT INTO app.vehicles (driver_id, make, model, category, seats, plate) VALUES (a, 'Marque', 'Modèle', 'berline', 4, NULL);
  UPDATE app.drivers SET status = 'verified', city = 'Nantes', siret = '12345678900011', billing_address = '1 rue Fictive', vat_regime = 'assujetti', vtc_registry = 'EVTC000' WHERE id = a;
  SELECT app.ready_steps(a) INTO s; ASSERT s = ARRAY['verified', 'tariff', 'listed', 'intro-review'], format('Sans plaque ni numéro de TVA : %s', s);
  UPDATE app.vehicles SET plate = 'AA-000-AA' WHERE driver_id = a; UPDATE app.drivers SET vat_regime = 'franchise' WHERE id = a;
  INSERT INTO app.driver_showcases (driver_id, facts) VALUES (a, '{}');
  INSERT INTO app.calendar_feeds (driver_id, token_hash) VALUES (a, '\x01');
  SELECT app.ready_steps(a) INTO s; ASSERT s = ARRAY['verified', 'tariff', 'vehicle', 'listed', 'billing', 'intro-review', 'calendar'], format('Fiche vide comptée : %s', s);
  UPDATE app.driver_showcases SET facts = ARRAY['lang-en'] WHERE driver_id = a; UPDATE app.driver_intros SET published = draft, draft = NULL WHERE driver_id = a;
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', adm::text, true);
  SELECT done INTO s FROM app.admin_ready_steps() WHERE driver_id = a; ASSERT s = ARRAY['verified', 'tariff', 'vehicle', 'listed', 'billing', 'facts', 'intro'], format('Administrateur : %s', s);
  RESET ROLE; RAISE EXCEPTION 'TESTS_OK';
END $test$;
