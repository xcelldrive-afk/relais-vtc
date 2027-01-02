-- Test : photo du ticket d'une dépense. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1030000-0000-4000-8000-00000000000a'; z uuid := 'a1030000-0000-4000-8000-00000000000b'; adm uuid := 'a1030000-0000-4000-8000-00000000000d';
  e uuid := gen_random_uuid(); e2 uuid := gen_random_uuid(); jpg bytea := '\xffd8ffe0'::bytea || decode(repeat('00', 200), 'hex'); n int; msg text;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A fictif', 'driver'), (z, 'Z fictif', 'driver'), (adm, 'Admin fictif', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-103-a', 'Fictif A', 'verified'), (z, 'fictif-103-z', 'Fictif Z', 'verified');
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  INSERT INTO app.driver_expenses (id, driver_id, spent_on, category, amount_cents) VALUES (e, a, '2026-11-03', 'carburant', 6000), (e2, a, '2026-11-04', 'peage', 300);
  PERFORM app.attach_expense_receipt(e, jpg); PERFORM app.attach_expense_receipt(e, jpg || '\x01'::bytea);
  SELECT count(*) INTO n FROM app.expense_receipts WHERE expense_id = e AND octet_length(image) = 205; ASSERT n = 1, 'Remplacement';
  BEGIN PERFORM app.attach_expense_receipt(e2, decode(repeat('41', 300), 'hex')); msg := 'accepté'; EXCEPTION WHEN check_violation THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Fichier qui n''est pas une photo';
  BEGIN PERFORM app.attach_expense_receipt(e2, jpg || decode(repeat('00', 300000), 'hex')); msg := 'accepté'; EXCEPTION WHEN check_violation THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Photo trop lourde';
  BEGIN INSERT INTO app.expense_receipts (expense_id, driver_id, image) VALUES (e2, a, jpg); msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Écriture directe';

  PERFORM set_config('app.user_id', z::text, true);
  SELECT count(*) INTO n FROM app.expense_receipts; ASSERT n = 0, 'Ticket d''un autre';
  BEGIN PERFORM app.attach_expense_receipt(e, jpg); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Ticket sur la dépense d''un autre';
  DELETE FROM app.expense_receipts WHERE expense_id = e; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 0, 'Suppression chez un autre';
  PERFORM set_config('app.user_id', adm::text, true); SELECT count(*) INTO n FROM app.expense_receipts; ASSERT n = 0, 'Administrateur';

  PERFORM set_config('app.user_id', a::text, true); DELETE FROM app.driver_expenses WHERE id = e; SELECT count(*) INTO n FROM app.expense_receipts; ASSERT n = 0, 'Ticket gardé après la dépense';
  PERFORM app.attach_expense_receipt(e2, jpg); DELETE FROM app.expense_receipts WHERE expense_id = e2; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 1, 'Retrait du ticket seul';
  SELECT count(*) INTO n FROM app.driver_expenses WHERE id = e2; ASSERT n = 1, 'Dépense perdue';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
