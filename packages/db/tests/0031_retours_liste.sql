DO $test$
DECLARE
  x uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  r record; failed boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (x, 'XCELL (test)', 'admin'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (b, 'test-b', 'Société B', 'pending');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  INSERT INTO app.feedback (author_id, kind, message) VALUES (b, 'idee', 'Une idée de test');
  failed := false;
  BEGIN PERFORM app.admin_list_feedback(); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Un chauffeur lit tous les retours';
  PERFORM set_config('app.user_id', x::text, true);
  SELECT * INTO r FROM app.admin_list_feedback() WHERE message = 'Une idée de test';
  ASSERT r.author = 'Société B' AND r.kind = 'idee' AND r.status = 'nouveau', format('Liste : %s', r);
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
