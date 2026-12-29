-- Test : adresses enregistrées du passager. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1200000-0000-4000-8000-00000000000a'; b uuid := 'a1200000-0000-4000-8000-00000000000b'; adm uuid := 'a1200000-0000-4000-8000-00000000000c';
  h uuid; h2 uuid; o uuid; n int; failed boolean; names text;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (adm, 'Admin fictif', 'admin');
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  h := app.save_my_place('home', 'ignoré', ' 8 rue Exemple, Orvault ', -1.62, 47.27);
  PERFORM app.save_my_place('work', NULL, '12 rue Exemple, Nantes', -1.56, 47.21);
  o := app.save_my_place('other', '  Salle   de sport ', '1 rue Exemple, Rezé', -1.55, 47.18);
  SELECT string_agg(name, ',') INTO names FROM app.my_places(); ASSERT names = 'Domicile,Travail,Salle de sport', format('Noms : %s', names);
  h2 := app.save_my_place('home', NULL, '9 rue Exemple, Vertou', -1.47, 47.16);
  ASSERT h = h2 AND (SELECT label FROM app.my_places() WHERE kind = 'home') = '9 rue Exemple, Vertou', 'Domicile remplacé, pas doublé';
  failed := false; BEGIN PERFORM app.save_my_place('other', 'salle de SPORT', 'Autre', 0, 45); EXCEPTION WHEN unique_violation THEN failed := true; END; ASSERT failed, 'Nom en double';
  failed := false; BEGIN PERFORM app.save_my_place('other', 'Domicile', 'Autre', 0, 45); EXCEPTION WHEN unique_violation THEN failed := true; END; ASSERT failed, 'Nom réservé';
  failed := false; BEGIN PERFORM app.save_my_place('autre', 'X', 'Autre', 0, 45); EXCEPTION WHEN invalid_parameter_value THEN failed := true; END; ASSERT failed, 'Genre libre';
  failed := false; BEGIN PERFORM app.save_my_place('other', 'X', 'Adresse', 0, 45); EXCEPTION WHEN check_violation THEN failed := true; END; ASSERT failed, 'Nom trop court';
  failed := false; BEGIN PERFORM app.save_my_place('other', 'Loin', 'Adresse', 200, 45); EXCEPTION WHEN check_violation THEN failed := true; END; ASSERT failed, 'Position impossible';
  FOR i IN 1..17 LOOP PERFORM app.save_my_place('other', 'Lieu ' || i, 'Adresse ' || i, 0, 45); END LOOP;
  failed := false; BEGIN PERFORM app.save_my_place('other', 'De trop', 'Adresse', 0, 45); EXCEPTION WHEN program_limit_exceeded THEN failed := true; END; ASSERT failed, 'Vingt au plus';
  PERFORM app.save_my_place('home', NULL, '8 rue Exemple, Orvault', -1.62, 47.27); -- remplacer reste possible
  failed := false; BEGIN INSERT INTO app.passenger_places (user_id, kind, name, label, lon, lat) VALUES (a, 'other', 'Direct', 'Adresse', 0, 45); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Écriture directe';
  failed := false; BEGIN PERFORM app.erase_old_places(); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Effacement hors serveur';
  -- Un autre compte, puis l'administrateur : rien à voir, rien à retirer.
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.my_places(); ASSERT n = 0, 'Adresses d''un autre';
  SELECT count(*) INTO n FROM app.passenger_places; ASSERT n = 0, 'Table d''un autre';
  DELETE FROM app.passenger_places WHERE id = o; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'Retrait chez un autre';
  PERFORM set_config('app.user_id', adm::text, true); SELECT count(*) INTO n FROM app.passenger_places; ASSERT n = 0, 'Lisible par l''administrateur';
  PERFORM set_config('app.user_id', '', true); SELECT count(*) INTO n FROM app.my_places(); ASSERT n = 0, 'Sans compte';
  failed := false; BEGIN PERFORM app.save_my_place('home', NULL, 'Adresse', 0, 45); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Écriture sans compte';
  PERFORM set_config('app.user_id', a::text, true);
  DELETE FROM app.passenger_places WHERE id = o; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 1, 'Retrait par son propriétaire';
  RESET ROLE;
  UPDATE app.passenger_places SET used_at = now() - interval '4 years' WHERE user_id = a AND kind = 'work';
  UPDATE app.passenger_places SET used_at = now() - interval '2 years' WHERE user_id = a AND kind = 'home';
  ASSERT app.erase_old_places() = 1, 'Trois ans sans usage';
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user; PERFORM app.my_places(); RESET ROLE;
  ASSERT (SELECT used_at FROM app.passenger_places WHERE user_id = a AND kind = 'home') > now() - interval '1 minute', 'Usage noté';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
