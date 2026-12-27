-- Test : fiche publique du chauffeur. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1060000-0000-4000-8000-00000000000a'; b uuid := 'a1060000-0000-4000-8000-00000000000b'; n int; msg text; bad text[];
BEGIN
  INSERT INTO app.profiles (id, display_name) VALUES (a, 'A fictif'), (b, 'B fictif');
  INSERT INTO app.drivers (id, slug, company_name, status, city, listed) VALUES (a, 'fictif-106-a', 'Fictif A', 'verified', 'Nantes', true), (b, 'fictif-106-b', 'Fictif B', 'pending', 'Nantes', true);
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.driver_showcases (driver_id, facts) VALUES (a, ARRAY['lang-en', 'pay-carte']);
  BEGIN INSERT INTO app.driver_showcases (driver_id, facts) VALUES (b, ARRAY['lang-en']); msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Fiche d''un autre';
  FOREACH msg IN ARRAY ARRAY['{lang-xx}', '{"Appelez le 06"}', '{NULL}', '{""}'] LOOP
    bad := msg::text[];
    BEGIN UPDATE app.driver_showcases SET facts = bad WHERE driver_id = a; msg := 'accepté'; EXCEPTION WHEN check_violation THEN msg := 'refus'; END; ASSERT msg = 'refus', format('Accepté : %s', bad);
  END LOOP;
  BEGIN PERFORM app.public_showcases(); msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Lecture générale par un chauffeur';
  PERFORM set_config('app.user_id', b::text, true); INSERT INTO app.driver_showcases (driver_id, facts) VALUES (b, ARRAY['lang-es']);
  SELECT count(*) INTO n FROM app.driver_showcases; ASSERT n = 1, 'Fiche d''un collègue visible';
  RESET ROLE;
  SELECT count(*) INTO n FROM app.public_showcases() WHERE slug LIKE 'fictif-106%'; ASSERT n = 1, 'Chauffeur non vérifié publié';
  UPDATE app.drivers SET listed = false WHERE id = a;
  SELECT count(*) INTO n FROM app.public_showcases() WHERE slug LIKE 'fictif-106%'; ASSERT n = 0, 'Hors annuaire mais listé';
  SELECT count(*) INTO n FROM app.public_showcases('FICTIF-106-A') WHERE facts = ARRAY['lang-en', 'pay-carte']; ASSERT n = 1, 'Sa propre page';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
