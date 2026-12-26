DO $test$
DECLARE
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  driver_id uuid := '22222222-2222-2222-2222-222222222222';
  other_id uuid := '33333333-3333-3333-3333-333333333333';
  cid uuid := '44444444-4444-4444-4444-444444444444';
  d jsonb;
  denied boolean := false;
BEGIN
  INSERT INTO app.profiles (id, display_name, role)
  VALUES (admin_id, 'Admin fictif', 'admin'), (driver_id, 'A fictif', 'driver'), (other_id, 'B fictif', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status)
  VALUES (driver_id, 'test-a', 'Société A', 'verified'), (other_id, 'test-b', 'Société B', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name, phone) VALUES (cid, driver_id, 'Client fictif', '+33600000001');
  INSERT INTO app.bookings (owner_driver_id, client_id, reference, source, status, pickup_at, pickup_address, dropoff_address, channel)
  VALUES
    (driver_id, cid, 'RV-2612-999901', 'own', 'cancelled', now() - interval '100 days', 'Adresse privée', 'Arrivée', 'page'),
    (driver_id, cid, 'RV-2612-999902', 'own', 'draft', now() + interval '100 days', 'Adresse privée', 'Arrivée', 'qr'),
    (driver_id, cid, 'RV-2612-999903', 'own', 'draft', now(), 'Adresse privée', 'Arrivée', NULL);
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', other_id::text, true);
  BEGIN PERFORM app.admin_public_reservation_by_reference('RV-2612-999901'); EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied;
  ASSERT NOT EXISTS (SELECT 1 FROM app.bookings WHERE reference='RV-2612-999901');
  PERFORM set_config('app.user_id', driver_id::text, true);
  ASSERT EXISTS (SELECT 1 FROM app.bookings WHERE reference='RV-2612-999901' AND (owner_driver_id=driver_id OR assigned_driver_id=driver_id));
  PERFORM set_config('app.user_id', admin_id::text, true);
  d := app.admin_public_reservation_by_reference('RV-2612-999901');
  ASSERT d->>'status'='cancelled' AND d->>'owner'='Société A';
  ASSERT (SELECT count(*) FROM jsonb_object_keys(d)) = 5;
  ASSERT position('Adresse privée' IN d::text) = 0;
  ASSERT app.admin_public_reservation_by_reference('RV-2612-999902')->>'status'='draft';
  ASSERT app.admin_public_reservation_by_reference('RV-2612-999903') IS NULL;
  ASSERT app.admin_public_reservation_by_reference('RV-2612-999999') IS NULL;
  denied := false;
  BEGIN PERFORM app.admin_public_reservation_by_reference('%'); EXCEPTION WHEN invalid_parameter_value THEN denied := true; END;
  ASSERT denied;
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
