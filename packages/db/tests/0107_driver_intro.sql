-- Test : présentation du chauffeur, relue avant publication. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1070000-0000-4000-8000-00000000000a'; b uuid := 'a1070000-0000-4000-8000-00000000000b'; adm uuid := 'a1070000-0000-4000-8000-00000000000d';
  t1 text := 'Chauffeur fictif depuis dix ans, je connais bien la région nantaise.'; t2 text := 'Chauffeur fictif depuis onze ans, je connais bien la région nantaise.'; bad text; n int; msg text; r record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver'), (b, 'B fictif', 'driver'), (adm, 'Admin fictif', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-107-a', 'Fictif A', 'verified'), (b, 'fictif-107-b', 'Fictif B', 'verified');
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true);
  FOREACH bad IN ARRAY ARRAY['Trop court', repeat('x', 501), t1 || ' Appelez le 06 12 34 56 78.', t1 || ' Écrivez à moi@exemple.test', t1 || ' Voir www.exemple', t1 || ' Mon site monsite.fr est complet', t1 || ' Tél. 06.12.34.56.78'] LOOP
    BEGIN PERFORM app.submit_driver_intro(bad); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Accepté : ' || left(bad, 90);
  END LOOP;
  PERFORM app.submit_driver_intro('  ' || replace(t1, ' ', E'\n ') || ' '); PERFORM app.submit_driver_intro(t1);
  SELECT * INTO r FROM app.driver_intros; ASSERT r.draft = t1 AND r.published IS NULL AND r.reason IS NULL, format('Envoi : %s', r);
  BEGIN UPDATE app.driver_intros SET published = t1; msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Publication directe';
  BEGIN PERFORM app.admin_decide_intro(a, t1, NULL); msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Le chauffeur se valide';
  BEGIN PERFORM app.admin_driver_intros(); msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Liste ouverte au chauffeur';
  PERFORM set_config('app.user_id', b::text, true); SELECT count(*) INTO n FROM app.driver_intros; ASSERT n = 0, 'Présentation d''un collègue';
  RESET ROLE; ASSERT app.public_driver_intro('fictif-107-a') IS NULL, 'Publiée sans relecture';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = adm AND title = 'Présentation à relire'; ASSERT n = 1, format('Alertes : %s', n);

  -- Texte changé pendant la relecture : rien n'est publié
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', adm::text, true);
  BEGIN PERFORM app.admin_decide_intro(a, t2, NULL); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Autre texte publié';
  PERFORM app.admin_decide_intro(a, t1, '');
  RESET ROLE; ASSERT app.public_driver_intro('FICTIF-107-A') = t1, 'Publication';

  -- Nouvelle version renvoyée : l'ancienne reste en ligne
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true); PERFORM app.submit_driver_intro(t2);
  PERFORM set_config('app.user_id', adm::text, true); SELECT * INTO r FROM app.admin_driver_intros() WHERE driver_id = a; ASSERT r.waiting AND r.draft = t2 AND r.published = t1, 'À relire';
  BEGIN PERFORM app.admin_decide_intro(a, t2, 'x'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Motif trop court';
  PERFORM app.admin_decide_intro(a, t2, 'Précise ton expérience'); RESET ROLE; ASSERT app.public_driver_intro('fictif-107-a') = t1, 'Ancienne version perdue';
  -- Texte en ligne renvoyé à l'identique : plus rien à relire ; retrait par XCELL ; retrait par le chauffeur
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true); PERFORM app.submit_driver_intro(t1); SELECT * INTO r FROM app.driver_intros; ASSERT r.draft IS NULL AND r.published = t1, 'Identique';
  PERFORM set_config('app.user_id', adm::text, true); PERFORM app.admin_decide_intro(a, t1, 'Promesse à retirer'); RESET ROLE; ASSERT app.public_driver_intro('fictif-107-a') IS NULL, 'Retrait par XCELL';
  SET LOCAL ROLE app_user; PERFORM set_config('app.user_id', a::text, true); SELECT * INTO r FROM app.driver_intros; ASSERT r.draft = t1 AND r.reason = 'Promesse à retirer', 'Motif lisible';
  PERFORM app.submit_driver_intro(' '); SELECT count(*) INTO n FROM app.driver_intros; ASSERT n = 0, 'Retrait par le chauffeur';
  RESET ROLE; SELECT count(*) INTO n FROM app.audit_logs WHERE entity = 'driver_intros' AND entity_id::text = a::text; ASSERT n = 3, format('Journal : %s', n);
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
