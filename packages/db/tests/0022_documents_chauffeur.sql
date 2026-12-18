DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  adm uuid := '99999999-9999-9999-9999-999999999999';
  d1 uuid; d2 uuid; n int; failed boolean; r record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver'), (adm, 'Admin (test)', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'pending'), (b, 'test-b', 'Société B', 'verified');

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  -- 1. Dépôt : clé dans le dossier du chauffeur, statut imposé
  INSERT INTO app.driver_documents (driver_id, kind, storage_key, mime, expires_on)
  VALUES (a, 'carte_vtc', 'documents-chauffeur/' || a || '/' || gen_random_uuid() || '.pdf', 'application/pdf', '2030-01-31') RETURNING id INTO d1;
  INSERT INTO app.driver_documents (driver_id, kind, storage_key, mime)
  VALUES (a, 'assurance_rc', 'documents-chauffeur/' || a || '/' || gen_random_uuid() || '.jpg', 'image/jpeg') RETURNING id INTO d2;
  SELECT count(*) INTO n FROM app.driver_documents WHERE status = 'submitted'; ASSERT n = 2, 'Dépôt';
  failed := false;
  BEGIN INSERT INTO app.driver_documents (driver_id, kind, storage_key, mime, status) VALUES (a, 'permis', 'documents-chauffeur/' || a || '/x.pdf', 'application/pdf', 'approved');
  EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Statut choisi par le chauffeur';
  failed := false;
  BEGIN INSERT INTO app.driver_documents (driver_id, kind, storage_key, mime) VALUES (a, 'permis', 'documents-chauffeur/' || b || '/x.pdf', 'application/pdf');
  EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Clé dans le dossier d''un autre chauffeur';
  failed := false;
  BEGIN INSERT INTO app.driver_documents (driver_id, kind, storage_key, mime) VALUES (b, 'permis', 'documents-chauffeur/' || b || '/x.pdf', 'application/pdf');
  EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Pièce déposée pour un autre chauffeur';
  failed := false;
  BEGIN UPDATE app.driver_documents SET status = 'approved' WHERE id = d1; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Le chauffeur valide sa pièce';
  failed := false;
  BEGIN PERFORM app.admin_review_document(d1, true, NULL); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Un chauffeur appelle la relecture';

  -- 2. Un autre chauffeur ne voit rien
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.driver_documents; ASSERT n = 0, 'B voit les pièces de A';

  -- 3. L'administrateur voit et relit ; refus sans motif interdit
  PERFORM set_config('app.user_id', adm::text, true);
  SELECT count(*) INTO n FROM app.driver_documents WHERE driver_id = a; ASSERT n = 2, 'Admin ne voit pas les pièces';
  failed := false;
  BEGIN PERFORM app.admin_review_document(d2, false, '  '); EXCEPTION WHEN invalid_parameter_value THEN failed := true; END;
  ASSERT failed, 'Refus sans motif';
  PERFORM app.admin_review_document(d1, true, NULL);
  PERFORM app.admin_review_document(d2, false, 'Attestation illisible');
  RESET ROLE;
  SELECT * INTO r FROM app.driver_documents WHERE id = d1; ASSERT r.status = 'approved' AND r.reviewed_by = adm AND r.reviewed_at IS NOT NULL, 'Validation';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND title = 'Document refusé' AND body = 'Assurance RC professionnelle · Attestation illisible';
  ASSERT n = 1, 'Notification de refus';
  SELECT count(*) INTO n FROM app.audit_logs WHERE action IN ('document.approved', 'document.rejected'); ASSERT n = 2, 'Journal';

  -- 4. Le chauffeur retire une pièce refusée, pas une pièce validée
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  DELETE FROM app.driver_documents WHERE id = d1; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'Pièce validée retirée';
  DELETE FROM app.driver_documents WHERE id = d2; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 1, 'Pièce refusée non retirée';
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
