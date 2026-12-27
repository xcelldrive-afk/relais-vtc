DO $test$
DECLARE
  x uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  c uuid := '33333333-3333-3333-3333-333333333333';
  f uuid; n int; failed boolean; r record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (x, 'XCELL (test)', 'admin'), (b, 'B (test)', 'driver'), (c, 'C (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (b, 'test-b', 'Société B', 'pending'), (c, 'test-c', 'Société C', 'verified');

  SET LOCAL ROLE app_user;
  -- 1. Un testeur (même pas encore vérifié) envoie un retour ; l'administrateur est prévenu
  PERFORM set_config('app.user_id', b::text, true);
  INSERT INTO app.feedback (author_id, kind, page, message) VALUES (b, 'bug', '/espace/courses', 'Le bouton ne répond pas') RETURNING id INTO f;
  -- on n'écrit pas pour un autre, ni un statut ou une réponse
  failed := false;
  BEGIN INSERT INTO app.feedback (author_id, message) VALUES (c, 'Au nom de C'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Retour au nom d''un autre';
  failed := false;
  BEGIN INSERT INTO app.feedback (author_id, message, status) VALUES (b, 'Déjà traité ?', 'traite'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Statut écrit par le testeur';
  failed := false;
  BEGIN INSERT INTO app.feedback (author_id, message, page) VALUES (b, 'Page bizarre', 'http://ailleurs'); EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Page hors du site';
  -- 2. Chacun ne voit que ses retours
  PERFORM set_config('app.user_id', c::text, true);
  SELECT count(*) INTO n FROM app.feedback; ASSERT n = 0, 'C voit le retour de B';
  failed := false;
  BEGIN PERFORM app.admin_handle_feedback(f, 'Corrigé'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Un chauffeur traite un retour';
  -- 3. XCELL voit tout, traite avec une réponse ; l'auteur est prévenu
  PERFORM set_config('app.user_id', x::text, true);
  SELECT count(*) INTO n FROM app.feedback; ASSERT n = 1, 'XCELL ne voit pas le retour';
  PERFORM app.admin_handle_feedback(f, ' Corrigé, merci ! ');
  PERFORM set_config('app.user_id', b::text, true);
  SELECT * INTO r FROM app.feedback WHERE id = f;
  ASSERT r.status = 'traite' AND r.answer = 'Corrigé, merci !' AND r.handled_at IS NOT NULL, format('Retour : %s', r);
  RESET ROLE;
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = x AND title = 'Retour testeur : problème' AND body LIKE 'Société B · Le bouton%' AND link = '/admin/retours';
  ASSERT n = 1, 'Administrateur non prévenu';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = b AND title = 'Ton retour a été traité' AND body = 'Corrigé, merci !';
  ASSERT n = 1, 'Auteur non prévenu';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
