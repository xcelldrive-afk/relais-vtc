-- Test : annuaire public (données fictives). À lancer sur une branche de test. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  c uuid := '33333333-3333-3333-3333-333333333333';
  d uuid := '44444444-4444-4444-4444-444444444444';
  e uuid := '55555555-5555-5555-5555-555555555555';
  r record; n int; failed boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver'), (c, 'C (test)', 'driver'), (d, 'D (test)', 'driver'), (e, 'E (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, city, status) VALUES
    (a, 'test-a', 'Société A', ' Nantes ', 'verified'),   -- listé
    (b, 'test-b', 'Société B', 'Nantes', 'suspended'),    -- suspendu
    (c, 'test-c', 'Société C', 'Rezé', 'verified'),       -- sans grille
    (d, 'test-d', 'Société D', '', 'verified'),           -- sans ville
    (e, 'test-e', 'Société E', 'Saint-Herblain', 'verified');
  INSERT INTO app.driver_tariffs (driver_id, base_cents, per_km_cents, per_min_cents, minimum_cents) VALUES
    (a, 1000, 150, 30, 2500), (b, 1000, 150, 30, 2500), (d, 1000, 150, 30, 2500), (e, 1000, 150, 30, 3000);
  INSERT INTO app.vehicles (driver_id, make, model, category, seats) VALUES (a, 'Peugeot', '508', 'berline', 4);

  SELECT count(*) INTO n FROM app.public_directory() WHERE slug LIKE 'test-%'; ASSERT n = 2, format('%s chauffeurs listés au lieu de 2', n);
  SELECT * INTO r FROM app.public_directory() WHERE slug = 'test-a';
  ASSERT r.city = 'Nantes' AND r.vehicle_label = 'Peugeot 508' AND r.minimum_cents = 2500, format('Fiche A : %s', r);

  -- Le chauffeur se retire de l'annuaire ; il ne change plus son lien lui-même
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', e::text, true);
  UPDATE app.drivers SET listed = false WHERE id = e;
  failed := false;
  BEGIN UPDATE app.drivers SET slug = 'nouveau-lien' WHERE id = e; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Le chauffeur change son lien directement';
  failed := false;
  BEGIN PERFORM * FROM app.public_directory(); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user lit l''annuaire par la fonction';
  RESET ROLE;
  SELECT count(*) INTO n FROM app.public_directory() WHERE slug = 'test-e'; ASSERT n = 0, 'Chauffeur retiré encore listé';

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
