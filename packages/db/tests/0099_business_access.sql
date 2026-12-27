-- Test : demande d'accès d'une société. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  adm uuid := '99000000-0000-4000-8000-00000000000a'; a uuid := '99000000-0000-4000-8000-00000000000b'; b uuid := '99000000-0000-4000-8000-00000000000c'; c uuid := '99000000-0000-4000-8000-00000000000d';
  org uuid; v uuid; r record; n int; base int;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (adm, 'Admin fictif', 'admin');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', adm::text, true); base := app.admin_business_access_pending();
  PERFORM set_config('app.user_id', a::text, true);
  BEGIN PERFORM app.business_request_access('Société fictive 99', '123', 'Contact', 'a@example.test', '+33600000099'); RAISE EXCEPTION 'SIRET court'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM app.business_request_access('Société fictive 99', '99999999900099', 'Contact Fictif', 'A@Example.test', '+33600000099');
  PERFORM app.business_request_access('Société fictive 99 bis', '99999999900099', 'Contact Fictif', 'a@example.test', '+33600000099');
  SELECT * INTO r FROM app.my_business_request(); ASSERT r.status = 'pending' AND r.company = 'Société fictive 99 bis', 'Demande corrigée';
  BEGIN PERFORM app.admin_business_requests(); RAISE EXCEPTION 'Liste ouverte'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM app.admin_decide_business_request(a, gen_random_uuid(), true, NULL, NULL, NULL); RAISE EXCEPTION 'Auto-validation'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM 1 FROM app.business_access_requests; RAISE EXCEPTION 'Lecture directe'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('app.user_id', b::text, true); SELECT count(*) INTO n FROM app.my_business_request(); ASSERT n = 0, 'Demande d''un autre';

  PERFORM set_config('app.user_id', adm::text, true); ASSERT app.admin_business_access_pending() = base + 1, 'Compteur';
  SELECT count(*) INTO n FROM app.notifications WHERE title = 'Entreprise : demande de compte'; ASSERT n = 1, 'Une seule alerte';
  SELECT * INTO r FROM app.admin_business_requests() x WHERE x.user_id = a; ASSERT r.same_org IS NULL AND r.email = 'a@example.test', 'Liste';
  BEGIN PERFORM app.admin_decide_business_request(a, gen_random_uuid(), true, NULL, NULL, NULL); RAISE EXCEPTION 'Ancienne version'; EXCEPTION WHEN serialization_failure THEN NULL; END;
  BEGIN PERFORM app.admin_decide_business_request(a, r.version, false, NULL, NULL, ' '); RAISE EXCEPTION 'Refus sans motif'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  org := app.admin_decide_business_request(a, r.version, true, NULL, NULL, NULL);
  BEGIN PERFORM app.admin_decide_business_request(a, r.version, true, NULL, NULL, NULL); RAISE EXCEPTION 'Deux décisions'; EXCEPTION WHEN serialization_failure THEN NULL; END;
  PERFORM set_config('app.user_id', a::text, true);
  SELECT o.name, o.siret, m.role INTO r FROM app.business_orgs o JOIN app.business_members m ON m.org_id = o.id WHERE o.id = org; ASSERT r.siret = '99999999900099' AND r.role = 'manager', 'Référent';

  -- Une collègue de la même société : on la rattache, sans créer de doublon
  PERFORM set_config('app.user_id', b::text, true); PERFORM app.business_request_access('SOCIETE FICTIVE', '99999999900099', 'Collègue', 'b@example.test', '+33600000098');
  PERFORM set_config('app.user_id', adm::text, true); SELECT * INTO r FROM app.admin_business_requests() x WHERE x.user_id = b; ASSERT r.same_org = org, 'Société reconnue';
  BEGIN PERFORM app.admin_decide_business_request(b, r.version, true, org, NULL, NULL); RAISE EXCEPTION 'Accès non choisi'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
  PERFORM app.admin_decide_business_request(b, r.version, true, org, 'booker', NULL);
  PERFORM set_config('app.user_id', b::text, true); ASSERT (SELECT role FROM app.business_members WHERE org_id = org AND user_id = b) = 'booker', 'Réservant';

  -- Refus motivé, puis nouvelle demande
  PERFORM set_config('app.user_id', c::text, true); PERFORM app.business_request_access('Autre fictive 99', '88888888800088', 'Contact', 'c@example.test', '+33600000097');
  PERFORM set_config('app.user_id', adm::text, true); SELECT version INTO v FROM app.admin_business_requests() x WHERE x.user_id = c; PERFORM app.admin_decide_business_request(c, v, false, NULL, NULL, 'SIRET introuvable');
  PERFORM set_config('app.user_id', c::text, true); SELECT * INTO r FROM app.my_business_request(); ASSERT r.status = 'declined' AND r.note = 'SIRET introuvable', 'Refus';
  PERFORM app.business_request_access('Autre fictive 99', '88888888800089', 'Contact', 'c@example.test', '+33600000097');
  PERFORM set_config('app.user_id', adm::text, true); ASSERT app.admin_business_access_pending() = base + 1, 'Nouvelle demande';
  RESET ROLE;
  BEGIN INSERT INTO app.profiles (id, display_name, role) VALUES (c, 'Chauffeur', 'driver'); INSERT INTO app.drivers (id, slug, company_name) VALUES (c, 'vtc-entreprise', 'X'); RAISE EXCEPTION 'Adresse réservée'; EXCEPTION WHEN check_violation THEN NULL; END;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
