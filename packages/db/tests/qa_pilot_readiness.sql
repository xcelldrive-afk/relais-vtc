-- Recette de diagnostic pilote sur une base de test uniquement, migrations 0001 à 0033 au minimum.
-- Aucun appel de création de réservation. TESTS_OK annule toutes les données fictives de la transaction.
DO $test$
DECLARE
  a uuid := gen_random_uuid();
  d uuid := gen_random_uuid();
  n integer;
  refused boolean := false;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'Administrateur fictif', 'admin'), (d, 'Chauffeur fictif', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status)
  VALUES (d, 'recette-' || substr(d::text, 1, 8), 'Fiche fictive', 'verified');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  SELECT count(*) INTO n FROM (SELECT id, company_name, slug, status FROM app.admin_list_drivers(NULL::app.driver_status) WHERE id = d LIMIT 51) q;
  ASSERT n = 1, 'La fiche fictive est absente du diagnostic administrateur';
  ASSERT pg_catalog.to_regprocedure('app.public_driver(text)') IS NOT NULL;
  ASSERT pg_catalog.to_regprocedure('app.public_driver_unavailable(text,timestamptz)') IS NOT NULL;
  ASSERT pg_catalog.to_regprocedure('app.public_booking_request(jsonb)') IS NOT NULL;
  ASSERT pg_catalog.to_regprocedure('app.public_booking_replay(uuid,text)') IS NOT NULL;
  ASSERT pg_catalog.to_regprocedure('app.public_booking_request_once(uuid,text,jsonb)') IS NOT NULL;
  ASSERT pg_catalog.to_regclass('app.public_booking_attempts') IS NOT NULL;
  ASSERT pg_catalog.to_regprocedure('app.public_tracking(text)') IS NOT NULL;
  PERFORM set_config('app.user_id', d::text, true);
  BEGIN
    PERFORM id, company_name, slug, status FROM app.admin_list_drivers(NULL::app.driver_status) LIMIT 51;
  EXCEPTION WHEN insufficient_privilege THEN refused := true;
  END;
  ASSERT refused, 'Un simple chauffeur peut lire la liste du diagnostic';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
