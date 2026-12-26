DO $test$
DECLARE
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  driver_id uuid := '22222222-2222-2222-2222-222222222222';
  carrier_id uuid := '33333333-3333-3333-3333-333333333333';
  cid uuid := '44444444-4444-4444-4444-444444444444';
  bid uuid := '55555555-5555-5555-5555-555555555555';
  pid uuid := '66666666-6666-6666-6666-666666666666';
  d jsonb;
  denied boolean;
BEGIN
  INSERT INTO app.profiles (id, display_name, role)
  VALUES (admin_id, 'Admin (test)', 'admin'), (driver_id, 'A (test)', 'driver'), (carrier_id, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status)
  VALUES (driver_id, 'test-a', 'Société A', 'verified'), (carrier_id, 'test-b', 'Société B', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name, phone) VALUES (cid, driver_id, 'Client fictif', '+33600000001');

  -- L'origine réelle du parcours passager est le channel (migration 0028), pas l'enum source.
  INSERT INTO app.bookings (owner_driver_id, client_id, reference, source, status, pickup_at, pickup_address, dropoff_address, channel)
  VALUES
    (driver_id, cid, 'RV-TEST-PAGE', 'own', 'draft', now() + interval '1 day', 'Départ privé fictif', 'Arrivée', 'page'),
    (driver_id, cid, 'RV-TEST-QR', 'own', 'draft', now() + interval '2 days', 'Départ', 'Arrivée', 'qr'),
    (driver_id, cid, 'RV-TEST-MANUEL', 'own', 'draft', now() + interval '1 day', 'Départ', 'Arrivée', NULL),
    (driver_id, cid, 'RV-TEST-TROP-LOIN', 'own', 'draft', now() + interval '45 days', 'Départ', 'Arrivée', 'page'),
    (driver_id, cid, 'RV-TEST-ANNULE', 'own', 'cancelled', now() - interval '1 day', 'Départ', 'Arrivée', 'page');
  INSERT INTO app.bookings (id, owner_driver_id, assigned_driver_id, client_id, reference, source, status, pickup_at, pickup_address, dropoff_address, channel)
    VALUES (bid, driver_id, carrier_id, cid, 'RV-TEST-RELAIS', 'own', 'draft', now() + interval '1 day', 'Départ', 'Arrivée', 'page');
  INSERT INTO app.price_versions (id, booking_id, total_cents, created_by) VALUES (pid, bid, 4000, driver_id);
  UPDATE app.bookings SET price_version_id = pid WHERE id = bid;
  UPDATE app.bookings SET status = 'confirmed' WHERE id = bid;

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', driver_id::text, true);
  denied := false;
  BEGIN PERFORM app.admin_public_reservations(); EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied, 'Un chauffeur ne doit pas voir les réservations réseau';

  PERFORM set_config('app.user_id', admin_id::text, true);
  d := app.admin_public_reservations('attente', 1);
  ASSERT d #>> '{counts,attente}' = '2' AND d #>> '{counts,cloturees}' = '1';
  ASSERT jsonb_array_length(d->'items') = 2 AND d #>> '{items,0,reference}' = 'RV-TEST-PAGE';
  ASSERT NOT ((d #> '{items,0}') ?| ARRAY['pickup_address','dropoff_address','phone','client_id','clientName','tracking_token']);
  ASSERT position('privé fictif' IN d::text) = 0;
  d := app.admin_public_reservations('confirmees', 1);
  ASSERT d #>> '{items,0,owner}' = 'Société A' AND d #>> '{items,0,carrier}' = 'Société B';
  ASSERT jsonb_array_length(app.admin_public_reservations('attente', 2)->'items') = 0;

  denied := false;
  BEGIN PERFORM app.admin_public_reservations('invalid', 1); EXCEPTION WHEN invalid_parameter_value THEN denied := true; END;
  ASSERT denied, 'Filtre inconnu accepté';
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
