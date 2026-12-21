DO $test$
DECLARE
  admin_id uuid := '11111111-1111-1111-1111-111111111111';
  a uuid := '22222222-2222-2222-2222-222222222222';
  b uuid := '33333333-3333-3333-3333-333333333333';
  c uuid := '44444444-4444-4444-4444-444444444444';
  d uuid := '55555555-5555-5555-5555-555555555555';
  ride uuid := '66666666-6666-6666-6666-666666666666';
  price uuid := '77777777-7777-7777-7777-777777777777';
  at_time timestamptz := now() + interval '1 day';
  result jsonb;
  denied boolean := false;
BEGIN
  INSERT INTO app.profiles (id, display_name, role)
  VALUES (admin_id, 'Admin', 'admin'), (a, 'AA', 'driver'), (b, 'BB', 'driver'), (c, 'CC', 'driver'), (d, 'DD', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status)
  VALUES (a,'dispatch-a','A','verified'), (b,'dispatch-b','B','verified'), (c,'dispatch-c','C','verified'), (d,'dispatch-d','D','pending');
  INSERT INTO app.bookings (owner_driver_id, source, reference, pickup_at, pickup_address, dropoff_address, channel)
  VALUES (a, 'own', 'RV-2710-100001', at_time, 'PII départ', 'PII arrivée', 'page'),
         (a, 'own', 'RV-2710-100002', at_time, 'X', 'Y', NULL);
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (d, b, 'Fictif');
  INSERT INTO app.bookings (id, client_id, owner_driver_id, assigned_driver_id, pickup_at, pickup_address, dropoff_address)
    VALUES (ride,d,b,c,at_time - interval '20 minutes','X','Y');
  INSERT INTO app.price_versions (id, booking_id, total_cents, duration_s, created_by)
    VALUES (price,ride,4000,1800,b);
  UPDATE app.bookings SET price_version_id = price WHERE id = ride;
  UPDATE app.bookings SET status = 'confirmed' WHERE id = ride;
  INSERT INTO app.unavailabilities(driver_id,starts_at,ends_at,label)
  VALUES (a,at_time + interval '10 minutes',at_time + interval '30 minutes','Motif privé'),
         (b,at_time - interval '1 hour',at_time,'Frontière exclue');
  -- B a une berline active adaptée, A uniquement un véhicule inactif, C un van d'une autre catégorie.
  INSERT INTO app.vehicles (driver_id, make, model, category, seats, is_active)
  VALUES (a,'Test','A','berline',4,false), (b,'Test','B','berline',4,true),
         (c,'Test','C','van',7,true), (c,'Test','petite','berline',1,true);
  UPDATE app.bookings SET passengers = 2 WHERE reference = 'RV-2710-100001';
  INSERT INTO app.driver_documents (driver_id, kind, storage_key, mime, status, expires_on)
  SELECT driver, doc, 'documents-chauffeur/' || driver || '/' || doc || '.pdf',
         'application/pdf', 'approved',
         CASE WHEN driver = c AND doc = 'assurance_rc' THEN (at_time AT TIME ZONE 'Europe/Paris')::date - 1
              WHEN doc IN ('permis','registre_vtc') THEN NULL
              ELSE (at_time AT TIME ZONE 'Europe/Paris')::date + 30 END
  FROM unnest(ARRAY[b,c]) driver
  CROSS JOIN unnest(ARRAY['carte_vtc','permis','registre_vtc','assurance_rc']::app.driver_doc_kind[]) doc;
  -- Un renouvellement reçu mais pas validé n'efface pas un justificatif toujours valable.
  INSERT INTO app.driver_documents (driver_id, kind, storage_key, mime, expires_on)
  VALUES (b,'assurance_rc','documents-chauffeur/' || b || '/renouvellement.pdf','application/pdf',NULL);
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  BEGIN PERFORM app.admin_dispatch_agenda('RV-2710-100001');
  EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied;
  PERFORM set_config('app.user_id', admin_id::text, true);
  SELECT app.admin_dispatch_agenda('RV-2710-100001') INTO result;
  ASSERT jsonb_array_length(result->'items') = 3;
  ASSERT result #>> '{items,0,agenda}' = 'libre';
  ASSERT result #>> '{items,1,agenda}' = 'absence';
  ASSERT result #>> '{items,2,agenda}' = 'course';
  ASSERT result #>> '{requirements,category}' = 'berline' AND result #>> '{requirements,passengers}' = '2';
  ASSERT result #>> '{items,0,vehicle}' = 'true' AND result #>> '{items,0,documents}' = 'true';
  ASSERT result #>> '{items,1,vehicle}' = 'false' AND result #>> '{items,1,documents}' = 'false';
  ASSERT result #>> '{items,2,vehicle}' = 'false' AND result #>> '{items,2,documents}' = 'false';
  ASSERT NOT ((result #> '{items,0}') ?| ARRAY['driver_id','label','pickup_address','client_id','phone']);
  ASSERT position('PII' IN result::text) = 0 AND position('Motif privé' IN result::text) = 0;
  ASSERT app.admin_dispatch_agenda('RV-2710-100002') IS NULL;
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
