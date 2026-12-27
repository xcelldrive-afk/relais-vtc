DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  n int; failed boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.message_templates (driver_id, lang, step, body) VALUES (a, 'fr', 'confirm', 'C''est noté {salutation}.');
  INSERT INTO app.message_templates (driver_id, lang, step, body) VALUES (a, 'fr', 'confirm', 'Nouveau texte')
    ON CONFLICT (driver_id, lang, step) DO UPDATE SET body = EXCLUDED.body, updated_at = now();
  SELECT count(*) INTO n FROM app.message_templates WHERE body = 'Nouveau texte'; ASSERT n = 1, 'Mise à jour';
  failed := false;
  BEGIN INSERT INTO app.message_templates (driver_id, lang, step, body) VALUES (b, 'fr', 'confirm', 'x'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Écrit pour un autre chauffeur';
  failed := false;
  BEGIN INSERT INTO app.message_templates (driver_id, lang, step, body) VALUES (a, 'de', 'confirm', 'x'); EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Langue inconnue acceptée';
  failed := false;
  BEGIN INSERT INTO app.message_templates (driver_id, lang, step, body) VALUES (a, 'fr', 'done', repeat('x', 601)); EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Texte trop long accepté';
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.message_templates; ASSERT n = 0, 'B lit les messages de A';
  PERFORM set_config('app.user_id', a::text, true);
  DELETE FROM app.message_templates WHERE lang = 'fr' AND step = 'confirm'; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 1, 'Retour au texte par défaut impossible';
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
