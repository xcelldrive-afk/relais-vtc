DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  p uuid; p2 uuid; n int; failed boolean; r record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified');

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.prospects (driver_id, name, kind, contact_name, email) VALUES (a, 'Hôtel Fictif', 'hotel', 'M. Réception', 'contact@exemple.test') RETURNING id INTO p;
  INSERT INTO app.prospects (driver_id, name) VALUES (a, 'Conciergerie Test') RETURNING id INTO p2;

  -- 1. Un autre chauffeur ne voit ni ne modifie rien
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.prospects; ASSERT n = 0, 'B voit les prospects de A';
  failed := false;
  BEGIN PERFORM app.prospect_contacted(p); EXCEPTION WHEN no_data_found THEN failed := true; END;
  ASSERT failed, 'B note un contact chez A';
  failed := false;
  BEGIN INSERT INTO app.prospects (driver_id, name) VALUES (a, 'Intrus'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'B ajoute un prospect à A';

  -- 2. Premier contact : relance prévue à J+5, puis J+14 après le premier contact, puis plus rien
  PERFORM set_config('app.user_id', a::text, true);
  SELECT * INTO r FROM app.prospect_contacted(p);
  ASSERT r.status = 'contacte' AND r.followups_done = 0 AND r.next_followup_at::date = (now() + interval '5 days')::date, format('1er contact : %s', r);
  SELECT * INTO r FROM app.prospect_contacted(p);
  ASSERT r.followups_done = 1 AND r.next_followup_at::date = (now() + interval '14 days')::date, format('Relance 1 : %s', r);
  SELECT * INTO r FROM app.prospect_contacted(p);
  ASSERT r.followups_done = 2 AND r.next_followup_at IS NULL, format('Relance 2 : %s', r);
  failed := false;
  BEGIN PERFORM app.prospect_contacted(p); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Troisième relance acceptée';

  -- 3. Un « non » arrête tout et ne se rouvre pas par une relance
  PERFORM app.prospect_contacted(p2);
  UPDATE app.prospects SET status = 'refus' WHERE id = p2;
  SELECT next_followup_at INTO r FROM app.prospect_list() WHERE id = p2; ASSERT r.next_followup_at IS NULL, 'Relance après un non';
  failed := false;
  BEGIN PERFORM app.prospect_contacted(p2); EXCEPTION WHEN raise_exception THEN failed := true; END;
  ASSERT failed, 'Relance d''un prospect qui a dit non';

  -- 4. Relances dues : seulement les prospects contactés, non refusés, dont la date est passée
  RESET ROLE;
  UPDATE app.prospects SET first_contact_at = now() - interval '6 days', followups_done = 0, status = 'contacte' WHERE id = p;
  SET LOCAL ROLE app_user;
  SELECT count(*) INTO n FROM app.prospect_list() WHERE next_followup_at <= now(); ASSERT n = 1, format('Relances dues : %s', n);

  -- 5. Champs bornés, suppression possible (droit d'opposition)
  failed := false;
  BEGIN INSERT INTO app.prospects (driver_id, name) VALUES (a, 'X'); EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Nom d''un caractère accepté';
  DELETE FROM app.prospects WHERE id = p2;
  SELECT count(*) INTO n FROM app.prospects; ASSERT n = 1, 'Suppression impossible';
  RESET ROLE;

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
