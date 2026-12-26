-- Test : dépenses du chauffeur. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1020000-0000-4000-8000-00000000000a'; z uuid := 'a1020000-0000-4000-8000-00000000000b'; adm uuid := 'a1020000-0000-4000-8000-00000000000d';
  e uuid := gen_random_uuid(); v uuid := gen_random_uuid(); ev uuid; r record; n int; msg text;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver'), (z, 'Z fictif', 'driver'), (adm, 'Admin fictif', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-102-a', 'Fictif A', 'verified'), (z, 'fictif-102-z', 'Fictif Z', 'verified');
  INSERT INTO app.vehicles (id, driver_id, make, model, category, seats) VALUES (v, a, 'Marque', 'Fictive', 'berline', 4);
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  INSERT INTO app.driver_expenses (id, driver_id, spent_on, category, amount_cents, monthly) VALUES (e, a, '2026-11-03', 'assurance', 12000, true);
  INSERT INTO app.driver_expenses (id, driver_id, spent_on, category, amount_cents) VALUES (e, a, '2026-11-03', 'assurance', 12000) ON CONFLICT (id) DO NOTHING;
  SELECT count(*) INTO n FROM app.driver_expenses; ASSERT n = 1, 'Double envoi';
  BEGIN INSERT INTO app.driver_expenses (id, driver_id, spent_on, category, amount_cents) VALUES (gen_random_uuid(), a, '2026-11-03', 'casino', 100); msg := 'accepté'; EXCEPTION WHEN check_violation THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Catégorie inconnue';
  BEGIN INSERT INTO app.driver_expenses (id, driver_id, spent_on, category, amount_cents) VALUES (gen_random_uuid(), a, '2026-11-03', 'autre', 0); msg := 'accepté'; EXCEPTION WHEN check_violation THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Montant nul';
  BEGIN INSERT INTO app.driver_expenses (id, driver_id, spent_on, category, amount_cents, ends_on) VALUES (gen_random_uuid(), a, '2026-11-03', 'autre', 100, '2026-12-01'); msg := 'accepté'; EXCEPTION WHEN check_violation THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Fin sans répétition';
  UPDATE app.driver_expenses SET ends_on = '2026-12-31' WHERE id = e; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 1, 'Arrêt de la répétition';
  BEGIN UPDATE app.driver_expenses SET amount_cents = 1 WHERE id = e; msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Montant modifiable';

  -- Carnet d'entretien : compté, sauf annulé
  PERFORM app.add_vehicle_maintenance(v, gen_random_uuid(), 'entretien', '2026-11-10', NULL, 8000, NULL); PERFORM app.add_vehicle_maintenance(v, gen_random_uuid(), 'autre', '2026-11-11', NULL, 500, NULL);
  PERFORM app.add_vehicle_maintenance(v, gen_random_uuid(), 'controle', '2026-10-11', NULL, 700, NULL);
  RESET ROLE; SELECT id INTO ev FROM app.vehicle_maintenance_events WHERE cost_cents = 500 AND driver_id = a; SET LOCAL ROLE app_user; PERFORM app.cancel_vehicle_maintenance(v, ev, 'Erreur');
  SELECT count(*) INTO n FROM app.my_maintenance_costs('2026-11-01', '2026-12-01') WHERE month = '2026-11' AND cents = 8000; ASSERT n = 1, 'Entretien';

  -- Privé : ni collègue, ni administrateur
  PERFORM set_config('app.user_id', z::text, true); SELECT count(*) INTO n FROM app.driver_expenses; ASSERT n = 0, 'Collègue'; DELETE FROM app.driver_expenses WHERE id = e; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'Suppression par un collègue';
  SELECT count(*) INTO n FROM app.my_maintenance_costs('2026-01-01', '2027-01-01'); ASSERT n = 0, 'Entretien d''un autre';
  BEGIN INSERT INTO app.driver_expenses (id, driver_id, spent_on, category, amount_cents) VALUES (gen_random_uuid(), a, '2026-11-03', 'autre', 100); msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Écriture chez un autre';
  PERFORM set_config('app.user_id', adm::text, true); SELECT count(*) INTO n FROM app.driver_expenses; ASSERT n = 0, 'Administrateur';
  PERFORM set_config('app.user_id', a::text, true); DELETE FROM app.driver_expenses WHERE id = e; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 1, 'Suppression';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
