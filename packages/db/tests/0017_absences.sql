DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  n int; failed boolean; u uuid;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified');

  -- 1. Le chauffeur enregistre et voit ses absences, pas celles des autres
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  INSERT INTO app.unavailabilities (driver_id, starts_at, ends_at, label)
  VALUES (a, '2026-12-24T23:00:00Z', '2026-12-26T23:00:00Z', 'Noël') RETURNING id INTO u;
  failed := false;
  BEGIN INSERT INTO app.unavailabilities (driver_id, starts_at, ends_at) VALUES (b, '2026-12-24T23:00:00Z', '2026-12-25T23:00:00Z');
  EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Absence écrite pour un autre chauffeur';
  failed := false;
  BEGIN INSERT INTO app.unavailabilities (driver_id, starts_at, ends_at) VALUES (a, '2026-12-25T23:00:00Z', '2026-12-24T23:00:00Z');
  EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Fin avant début acceptée';
  failed := false;
  BEGIN INSERT INTO app.unavailabilities (driver_id, starts_at, ends_at) VALUES (a, '2027-01-01T00:00:00Z', '2027-06-01T00:00:00Z');
  EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, 'Absence de plus de 3 mois acceptée';
  PERFORM set_config('app.user_id', b::text, true);
  SELECT count(*) INTO n FROM app.unavailabilities; ASSERT n = 0, 'B voit les absences de A';
  DELETE FROM app.unavailabilities WHERE id = u; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'B efface une absence de A';
  failed := false;
  BEGIN PERFORM app.public_driver_unavailable('test-a', now()); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user appelle la fonction publique';
  RESET ROLE;

  -- 2. Page publique : absent au début, pas à la fin exacte, pas pour un autre chauffeur
  ASSERT app.public_driver_unavailable('test-a', '2026-12-24T23:00:00Z'), 'Début non bloqué';
  ASSERT app.public_driver_unavailable('TEST-A', '2026-12-25T12:00:00Z'), 'Milieu non bloqué';
  ASSERT NOT app.public_driver_unavailable('test-a', '2026-12-26T23:00:00Z'), 'Fin bloquée';
  ASSERT NOT app.public_driver_unavailable('test-b', '2026-12-25T12:00:00Z'), 'Autre chauffeur bloqué';

  -- 3. Le chauffeur retire son absence
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  DELETE FROM app.unavailabilities WHERE id = u; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 1, 'Retrait impossible';
  RESET ROLE;
  ASSERT NOT app.public_driver_unavailable('test-a', '2026-12-25T12:00:00Z'), 'Encore bloqué après retrait';

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
