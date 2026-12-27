-- Test : majorations de la grille. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE a uuid := 'a1120000-0000-4000-8000-00000000000a'; b uuid := 'a1120000-0000-4000-8000-00000000000b'; t jsonb; n int;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver'), (b, 'B fictif', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status, city) VALUES (a, 'fictif-112-a', 'Fictif A', 'verified', 'Nantes'), (b, 'fictif-112-b', 'Fictif B', 'verified', 'Nantes');
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.driver_tariffs (driver_id, base_cents, per_km_cents, minimum_cents) VALUES (a, 500, 200, 2000);
  RESET ROLE; SELECT tariff INTO t FROM app.public_driver('fictif-112-a');
  ASSERT t->'surcharge' = '{"nightPct":0,"nightFrom":20,"nightTo":7,"sundayPct":0}'::jsonb AND (t->>'baseCents')::int = 500, format('Par défaut : %s', t);
  SET LOCAL ROLE app_user; UPDATE app.driver_tariffs SET night_pct = 20, night_from = 21, night_to = 6, sunday_pct = 10 WHERE driver_id = a;
  RESET ROLE; SELECT tariff INTO t FROM app.public_driver('fictif-112-a'); ASSERT t->'surcharge' = '{"nightPct":20,"nightFrom":21,"nightTo":6,"sundayPct":10}'::jsonb, format('Réglée : %s', t);
  SET LOCAL ROLE app_user;
  BEGIN UPDATE app.driver_tariffs SET night_pct = 101 WHERE driver_id = a; RAISE EXCEPTION 'Majoration de 101 pour cent'; EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN UPDATE app.driver_tariffs SET sunday_pct = -5 WHERE driver_id = a; RAISE EXCEPTION 'Majoration négative'; EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN UPDATE app.driver_tariffs SET night_from = 6 WHERE driver_id = a; RAISE EXCEPTION 'Plage vide'; EXCEPTION WHEN check_violation THEN NULL; END;
  PERFORM set_config('app.user_id', b::text, true);
  UPDATE app.driver_tariffs SET night_pct = 50 WHERE driver_id = a; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'Grille d''un collègue modifiée';
  RESET ROLE; RAISE EXCEPTION 'TESTS_OK';
END $test$;
