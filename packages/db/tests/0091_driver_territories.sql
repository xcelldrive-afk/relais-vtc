-- Test : villes et département d'un chauffeur dans l'annuaire public.
-- Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '91000000-0000-4000-8000-00000000000a'; b uuid := '91000000-0000-4000-8000-00000000000b';
  r record; n int; msg text; bad text[]; dept text;
BEGIN
  INSERT INTO app.profiles (id, display_name) VALUES (a, 'A fictif'), (b, 'B fictif');
  INSERT INTO app.drivers (id, slug, company_name, status, city) VALUES (a, 'fictif-91-a', 'Fictif A', 'verified', 'Rezé'), (b, 'fictif-91-b', 'Fictif B', 'pending', 'Nantes');
  INSERT INTO app.driver_tariffs (driver_id, base_cents, per_km_cents, minimum_cents) VALUES (a, 500, 200, 2000), (b, 500, 200, 2000);

  SELECT * INTO r FROM app.public_directory() WHERE slug = 'fictif-91-a';
  ASSERT r.department IS NULL AND r.cities = '{}', 'Sans déclaration : sa ville seulement';

  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.driver_territories (driver_id, department, cities) VALUES (a, '44', ARRAY['nantes', 'saint-nazaire']);
  UPDATE app.driver_territories SET cities = ARRAY['nantes', 'la-baule-escoublac'] WHERE driver_id = a;
  BEGIN INSERT INTO app.driver_territories (driver_id, department) VALUES (b, '44'); msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END;
  ASSERT msg = 'refus', 'Un chauffeur déclare les villes d''un autre';
  FOREACH dept IN ARRAY ARRAY['20', '96', '00', '2C', '4', '974'] LOOP
    BEGIN UPDATE app.driver_territories SET department = dept WHERE driver_id = a; msg := 'accepté'; EXCEPTION WHEN check_violation THEN msg := 'refus'; END;
    ASSERT msg = 'refus', 'Département accepté : ' || dept;
  END LOOP;
  FOREACH msg IN ARRAY ARRAY['{Nantes}', '{"a b"}', '{""}', '{a,b,c,d,e,f,g}', '{NULL}', '{"../x"}'] LOOP
    bad := msg::text[];
    BEGIN UPDATE app.driver_territories SET cities = bad WHERE driver_id = a; msg := 'accepté'; EXCEPTION WHEN check_violation THEN msg := 'refus'; END;
    ASSERT msg = 'refus', format('Villes acceptées : %s', bad);
  END LOOP;
  BEGIN PERFORM app.public_directory(); msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Annuaire brut lisible par app_user';
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.driver_territories; ASSERT n = 0, 'Déclaration d''un collègue visible';
  RESET ROLE;

  UPDATE app.driver_territories SET cities = ARRAY['nantes', 'la-baule-escoublac'] WHERE driver_id = a;
  SELECT * INTO r FROM app.public_directory() WHERE slug = 'fictif-91-a';
  ASSERT r.department = '44' AND r.cities = ARRAY['nantes', 'la-baule-escoublac'] AND r.city = 'Rezé', format('Annuaire : %s', r);
  SELECT count(*) INTO n FROM app.public_directory() WHERE slug = 'fictif-91-b'; ASSERT n = 0, 'Chauffeur non vérifié dans l''annuaire';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
