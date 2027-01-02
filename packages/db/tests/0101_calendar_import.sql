-- Test : agenda personnel importé. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1010000-0000-4000-8000-00000000000a'; z uuid := 'a1010000-0000-4000-8000-00000000000b';
  s1 text := repeat('x', 60); s2 text := repeat('y', 60); t timestamptz := date_trunc('hour', now()) + interval '2 days'; r record; n int; msg text; f text;
BEGIN
  INSERT INTO app.profiles (id, display_name) VALUES (a, 'A fictif'), (z, 'Z fictif');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-101-a', 'Fictif A', 'verified'), (z, 'fictif-101-z', 'Fictif Z', 'verified');
  PERFORM set_config('app.user_id', gen_random_uuid()::text, true); SET LOCAL ROLE app_user;
  BEGIN PERFORM app.set_calendar_import('google', s1); msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Compte sans fiche chauffeur';
  PERFORM set_config('app.user_id', a::text, true); PERFORM app.set_calendar_import('google', s1);
  SELECT * INTO r FROM app.my_calendar_import(); ASSERT r.source = 'google' AND NOT r.block_online AND r.read_at IS NULL, 'Réglage de départ';
  BEGIN PERFORM app.set_calendar_import('pirate', s1); msg := 'accepté'; EXCEPTION WHEN check_violation THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Source inconnue';

  -- Lecture : une prise à la fois, résultat posé
  RESET ROLE; SELECT count(*) INTO n FROM app.claim_calendar_imports(a) WHERE sealed_url = s1; ASSERT n = 1, 'Prise';
  SELECT count(*) INTO n FROM app.claim_calendar_imports(a); ASSERT n = 0, 'Relu avant 15 minutes';
  ASSERT app.store_calendar_busy(a, s1, jsonb_build_array(jsonb_build_array(t, t + interval '1 hour'), jsonb_build_array(t, t + interval '2 hours'), jsonb_build_array(t + interval '5 hours', t + interval '5 hours'))), 'Résultat';
  SELECT count(*) INTO n FROM app.calendar_busy WHERE driver_id = a; ASSERT n = 1, 'Doublon ou créneau vide gardé';
  SET LOCAL ROLE app_user;
  SELECT * INTO r FROM app.my_calendar_busy(t - interval '1 day', t + interval '1 day'); ASSERT r.starts_at = t AND r.ends_at = t + interval '2 hours', 'Heures occupées';
  SELECT count(*) INTO n FROM app.my_calendar_busy(t + interval '2 hours', t + interval '3 hours'); ASSERT n = 0, 'Fin exclue';
  PERFORM set_config('app.user_id', z::text, true); SELECT count(*) INTO n FROM app.my_calendar_busy(t - interval '1 day', t + interval '1 day'); ASSERT n = 0, 'Agenda d''un autre';

  -- Réservation en ligne : fermée seulement si le chauffeur l'a choisi
  RESET ROLE; ASSERT NOT app.public_driver_unavailable('fictif-101-a', t), 'Fermé sans accord';
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user; PERFORM app.set_calendar_block(true); RESET ROLE;
  ASSERT app.public_driver_unavailable('Fictif-101-A', t + interval '90 minutes') AND app.public_driver_unavailable('fictif-101-a', t - interval '30 minutes'), 'Créneau occupé ouvert';
  ASSERT NOT app.public_driver_unavailable('fictif-101-a', t - interval '1 hour') AND NOT app.public_driver_unavailable('fictif-101-a', t + interval '2 hours') AND NOT app.public_driver_unavailable('fictif-101-z', t), 'Créneau libre fermé';

  -- Panne : les heures connues restent, les essais s'espacent
  ASSERT app.store_calendar_busy(a, s1, NULL), 'Échec noté'; SELECT count(*) INTO n FROM app.calendar_busy WHERE driver_id = a; ASSERT n = 1, 'Heures perdues sur une panne';
  UPDATE app.calendar_imports SET checked_at = now() - interval '20 minutes' WHERE driver_id = a; SELECT count(*) INTO n FROM app.claim_calendar_imports(a); ASSERT n = 0, 'Essai trop tôt après un échec';
  UPDATE app.calendar_imports SET checked_at = now() - interval '31 minutes' WHERE driver_id = a; SELECT count(*) INTO n FROM app.claim_calendar_imports(); ASSERT n = 1, 'Nouvel essai';

  -- Changement d'agenda : l'ancien contenu part, un résultat en retard est ignoré
  SET LOCAL ROLE app_user; PERFORM app.set_calendar_import('apple', s2); RESET ROLE;
  SELECT count(*) INTO n FROM app.calendar_busy WHERE driver_id = a; ASSERT n = 0, 'Ancien agenda gardé';
  ASSERT NOT app.store_calendar_busy(a, s1, jsonb_build_array(jsonb_build_array(t, t + interval '1 hour'))), 'Résultat en retard accepté';
  SET LOCAL ROLE app_user; SELECT * INTO r FROM app.my_calendar_import(); ASSERT r.source = 'apple' AND r.block_online AND r.failures = 0, 'Le choix du chauffeur est gardé';
  PERFORM app.remove_calendar_import(); SELECT count(*) INTO n FROM app.my_calendar_import(); ASSERT n = 0, 'Retrait';

  RESET ROLE; FOREACH f IN ARRAY ARRAY['app.claim_calendar_imports(uuid,int)', 'app.store_calendar_busy(uuid,text,jsonb)', 'app.public_driver_unavailable(text,timestamptz)'] LOOP
    ASSERT NOT has_function_privilege('app_user', f, 'EXECUTE'), f || ' ouverte'; END LOOP;
  ASSERT NOT has_table_privilege('app_user', 'app.calendar_imports', 'SELECT') AND NOT has_table_privilege('app_user', 'app.calendar_busy', 'SELECT'), 'Tables lisibles';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
