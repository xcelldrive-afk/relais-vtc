-- Test : photo principale du véhicule (données fictives). Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  t text; n int; failed boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, city, status) VALUES (a, 'test-a', 'Société A', 'Nantes', 'verified');
  INSERT INTO app.driver_tariffs (driver_id, base_cents, per_km_cents, per_min_cents, minimum_cents) VALUES (a, 1000, 150, 30, 2500);
  INSERT INTO app.vehicles (driver_id, make, model, photo_keys) VALUES (a, 'Peugeot', '508', ARRAY['vehicles/x/1.jpg', 'vehicles/x/2.jpg']);
  SELECT vehicle_photo INTO t FROM app.public_driver('test-a'); ASSERT t = 'vehicles/x/1.jpg', format('Page : %s', t);
  SELECT vehicle_photo INTO t FROM app.public_directory() WHERE slug = 'test-a'; ASSERT t = 'vehicles/x/1.jpg', format('Annuaire : %s', t);
  UPDATE app.vehicles SET photo_keys = '{}' WHERE driver_id = a;
  SELECT vehicle_photo INTO t FROM app.public_driver('test-a'); ASSERT t IS NULL, 'Photo sans photo';
  failed := false;
  BEGIN UPDATE app.vehicles SET photo_keys = ARRAY['1','2','3','4','5','6','7'] WHERE driver_id = a; EXCEPTION WHEN check_violation THEN failed := true; END;
  ASSERT failed, '7 photos acceptées';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
