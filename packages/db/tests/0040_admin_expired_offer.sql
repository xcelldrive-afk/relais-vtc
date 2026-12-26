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
  target_booking uuid;
  target_price uuid := '88888888-8888-8888-8888-888888888888';
  offer_id uuid;
  replacement_id uuid;
  legacy_booking uuid;
  legacy_price uuid;
  legacy_offer uuid;
  target_quote jsonb;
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
  INSERT INTO app.vehicles (driver_id, make, model, category, seats, is_active, luggage_capacity)
  VALUES (b,'Test','petit coffre large','berline',1,true,8);
  UPDATE app.vehicles SET luggage_capacity = 1 WHERE driver_id = b AND model = 'B';
  UPDATE app.bookings SET passengers = 2, luggage = 3 WHERE reference = 'RV-2710-100001';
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
  UPDATE app.bookings SET pickup_point = public.ST_SetSRID(public.ST_MakePoint(-1.5418, 47.2173),4326)::public.geography
    WHERE reference = 'RV-2710-100001';
  INSERT INTO app.driver_pickup_zones(driver_id,zones) VALUES (a,ARRAY['brest']), (b,ARRAY['nantes']);
  INSERT INTO app.driver_dispatch_windows(driver_id,starts_at,ends_at)
  VALUES (b,at_time,at_time + interval '1 hour'), (a,at_time - interval '1 hour',at_time + interval '45 minutes');
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  BEGIN PERFORM app.admin_dispatch_agenda('RV-2710-100001');
  EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied;
  ASSERT NOT EXISTS (SELECT 1 FROM app.driver_dispatch_windows WHERE driver_id = b);
  DELETE FROM app.driver_dispatch_windows WHERE driver_id = b;
  ASSERT NOT FOUND;
  denied := false;
  BEGIN INSERT INTO app.driver_dispatch_windows(driver_id,starts_at,ends_at)
    VALUES (b,at_time,at_time + interval '2 hours');
  EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied;
  ASSERT NOT EXISTS (SELECT 1 FROM app.driver_pickup_zones WHERE driver_id = b);
  denied := false;
  BEGIN INSERT INTO app.driver_pickup_zones(driver_id,zones) VALUES (c,ARRAY['nantes']);
  EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied;
  UPDATE app.driver_pickup_zones SET zones = ARRAY['brest'] WHERE driver_id = b;
  ASSERT NOT FOUND;
  UPDATE app.driver_pickup_zones SET zones = ARRAY['brest'] WHERE driver_id = a;
  ASSERT FOUND;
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
  ASSERT result #>> '{items,0,pickup_zone}' = 'couverte';
  ASSERT result #>> '{items,1,pickup_zone}' = 'hors-zone';
  ASSERT result #>> '{items,2,pickup_zone}' = 'inconnue';
  ASSERT result #>> '{pickup_check}' = 'localisee';
  ASSERT result #>> '{requirements,luggage}' = '3';
  ASSERT result #>> '{items,0,availability}' = 'couverte';
  ASSERT result #>> '{items,1,availability}' = 'partielle';
  ASSERT result #>> '{items,2,availability}' = 'non-declaree';
  ASSERT NOT ((result #> '{items,0}') ?| ARRAY['starts_at','ends_at','windows']);
  ASSERT result #>> '{items,0,luggage_match}' = 'insuffisante';
  ASSERT result #>> '{items,1,luggage_match}' = 'sans-vehicule';
  PERFORM set_config('app.user_id', a::text, true);
  UPDATE app.vehicles SET luggage_capacity = 3 WHERE driver_id = b AND model = 'B';
  ASSERT NOT FOUND;
  PERFORM set_config('app.user_id', b::text, true);
  UPDATE app.vehicles SET luggage_capacity = 3 WHERE driver_id = b AND model = 'B';
  ASSERT FOUND;
  PERFORM set_config('app.user_id', admin_id::text, true);
  ASSERT app.admin_dispatch_agenda('RV-2710-100001') #>> '{items,0,luggage_match}' = 'compatible';
  PERFORM set_config('app.user_id', b::text, true);
  UPDATE app.vehicles SET luggage_capacity = NULL WHERE driver_id = b AND model = 'B';
  PERFORM set_config('app.user_id', admin_id::text, true);
  ASSERT app.admin_dispatch_agenda('RV-2710-100001') #>> '{items,0,luggage_match}' = 'inconnue';
  ASSERT NOT ((result #> '{items,0}') ?| ARRAY['driver_id','label','pickup_address','client_id','phone']);
  ASSERT position('PII' IN result::text) = 0 AND position('Motif privé' IN result::text) = 0;
  ASSERT app.admin_dispatch_agenda('RV-2710-100002') IS NULL;
  RESET ROLE;
  UPDATE app.bookings SET pickup_point = NULL, luggage = 0 WHERE reference = 'RV-2710-100001';
  SET LOCAL ROLE app_user;
  result := app.admin_dispatch_agenda('RV-2710-100001');
  ASSERT result #>> '{pickup_check}' = 'non-localisee';
  ASSERT result #>> '{items,0,luggage_match}' = 'compatible';
  ASSERT NOT EXISTS (SELECT 1 FROM jsonb_array_elements(result->'items') x WHERE x->>'pickup_zone' <> 'inconnue');
  RESET ROLE;
  UPDATE app.vehicles SET luggage_capacity = 3 WHERE driver_id = b AND model = 'B';
  UPDATE app.bookings SET pickup_point = public.ST_SetSRID(public.ST_MakePoint(-1.5418,47.2173),4326)::public.geography
    WHERE reference = 'RV-2710-100001' RETURNING id INTO target_booking;
  INSERT INTO app.clients (owner_driver_id, full_name) VALUES (a,'Client confidentiel');
  UPDATE app.bookings SET client_id = (SELECT id FROM app.clients WHERE owner_driver_id = a) WHERE id = target_booking;
  INSERT INTO app.price_versions (id,booking_id,total_cents,created_by) VALUES (target_price,target_booking,10000,a);
  UPDATE app.bookings SET price_version_id = target_price WHERE id = target_booking;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', admin_id::text, true);
  ASSERT app.admin_create_dispatch_offer('RV-2710-100001', b, 1000, 0) = 'unavailable';
  RESET ROLE;
  UPDATE app.bookings SET status = 'confirmed' WHERE id = target_booking;
  SET LOCAL ROLE app_user;
  -- Après 0055, le détenteur doit choisir lui-même la commission avant le dispatch.
  IF to_regprocedure('app.set_booking_commission_choice(uuid,integer)') IS NOT NULL THEN
    PERFORM set_config('app.user_id', a::text, true);
    EXECUTE 'SELECT app.set_booking_commission_choice($1,$2)' USING target_booking,1000;
  END IF;
  PERFORM set_config('app.user_id', c::text, true);
  denied := false;
  BEGIN PERFORM app.admin_create_dispatch_offer('RV-2710-100001', b, 1000, 0);
  EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied;
  PERFORM set_config('app.user_id', admin_id::text, true);
  target_quote := app.admin_dispatch_agenda('RV-2710-100001');
  ASSERT target_quote #>> '{offer,state}' = 'ready';
  ASSERT target_quote #>> '{items,0,offer_target}' = b::text;
  ASSERT app.admin_create_dispatch_offer('RV-2710-100001', b, 1000, 0) = 'price_changed';
  ASSERT app.admin_create_dispatch_offer('RV-2710-100001', c, 1000, (target_quote #>> '{offer,net_cents}')::bigint) = 'ineligible';
  ASSERT app.admin_create_dispatch_offer('RV-2710-100001', b, 1000, (target_quote #>> '{offer,net_cents}')::bigint) = 'sent';
  ASSERT app.admin_create_dispatch_offer('RV-2710-100001', b, 1000, (target_quote #>> '{offer,net_cents}')::bigint) = 'unavailable';
  ASSERT app.admin_dispatch_agenda('RV-2710-100001') #>> '{offer,state}' = 'already_offered';
  PERFORM set_config('app.user_id', b::text, true);
  SELECT s.share_id INTO offer_id FROM app.my_offers() s WHERE s.booking_id = target_booking;
  ASSERT offer_id IS NOT NULL;
  PERFORM set_config('app.user_id', c::text, true);
  ASSERT NOT EXISTS (SELECT 1 FROM app.my_offers() s WHERE s.booking_id = target_booking);
  denied := false;
  BEGIN PERFORM app.accept_share(offer_id); EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied;
  PERFORM set_config('app.user_id', admin_id::text, true);
  ASSERT app.admin_expired_dispatch_offer('RV-2710-100001') IS NULL;
  ASSERT NOT app.admin_release_expired_dispatch_offer('RV-2710-100001',offer_id);
  RESET ROLE;

  UPDATE app.shares SET expires_at = now() - interval '1 minute' WHERE id = offer_id;
  UPDATE app.bookings SET status = 'cancelled' WHERE id = ride;
  UPDATE app.vehicles SET seats = 4, luggage_capacity = 3 WHERE driver_id = c AND model = 'petite';
  UPDATE app.driver_documents SET expires_on = (at_time AT TIME ZONE 'Europe/Paris')::date + 30
    WHERE driver_id = c AND kind = 'assurance_rc';
  INSERT INTO app.driver_pickup_zones (driver_id,zones) VALUES (c,ARRAY['nantes']);
  INSERT INTO app.driver_dispatch_windows (driver_id,starts_at,ends_at) VALUES (c,at_time,at_time + interval '1 hour');

  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', b::text, true);
  denied := false;
  BEGIN PERFORM app.admin_release_expired_dispatch_offer('RV-2710-100001',offer_id);
  EXCEPTION WHEN insufficient_privilege THEN denied := true; END;
  ASSERT denied;
  denied := false;
  BEGIN PERFORM app.accept_share(offer_id); EXCEPTION WHEN raise_exception THEN denied := true; END;
  ASSERT denied;

  -- Une offre créée directement par le détenteur ne relève pas de la reprise du dispatch.
  RESET ROLE;
  INSERT INTO app.bookings (owner_driver_id, client_id, reference, pickup_at, pickup_address, dropoff_address, channel)
  VALUES (a,(SELECT id FROM app.clients WHERE owner_driver_id = a),'RV-2710-100003',at_time,'X','Y','page')
  RETURNING id INTO legacy_booking;
  INSERT INTO app.price_versions (booking_id,total_cents,created_by) VALUES (legacy_booking,10000,a) RETURNING id INTO legacy_price;
  UPDATE app.bookings SET price_version_id = legacy_price WHERE id = legacy_booking;
  UPDATE app.bookings SET status = 'confirmed' WHERE id = legacy_booking;
  INSERT INTO app.shares(booking_id,from_driver_id,to_driver_id,commission_bp,expires_at)
  VALUES (legacy_booking,a,b,1000,now() - interval '1 minute') RETURNING id INTO legacy_offer;
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', admin_id::text, true);
  ASSERT app.admin_expired_dispatch_offer('RV-2710-100003') IS NULL;
  ASSERT NOT app.admin_release_expired_dispatch_offer('RV-2710-100003',legacy_offer);
  ASSERT app.admin_expired_dispatch_offer('RV-2710-100001')->>'offer_id' = offer_id::text;
  ASSERT NOT app.admin_release_expired_dispatch_offer('RV-2710-100002',offer_id);
  ASSERT app.admin_release_expired_dispatch_offer('RV-2710-100001',offer_id);
  ASSERT NOT app.admin_release_expired_dispatch_offer('RV-2710-100001',offer_id);
  ASSERT app.admin_expired_dispatch_offer('RV-2710-100001') IS NULL;
  target_quote := app.admin_dispatch_agenda('RV-2710-100001');
  ASSERT target_quote #>> '{offer,state}' = 'ready';
  ASSERT app.admin_create_dispatch_offer('RV-2710-100001',c,1000,(target_quote #>> '{offer,net_cents}')::bigint) = 'sent';
  ASSERT NOT app.admin_release_expired_dispatch_offer('RV-2710-100001',offer_id);

  PERFORM set_config('app.user_id', c::text, true);
  SELECT s.share_id INTO replacement_id FROM app.my_offers() s WHERE s.booking_id = target_booking;
  ASSERT replacement_id IS NOT NULL AND replacement_id <> offer_id;
  PERFORM app.accept_share(replacement_id);
  PERFORM set_config('app.user_id', admin_id::text, true);
  ASSERT NOT app.admin_release_expired_dispatch_offer('RV-2710-100001',replacement_id);
  RESET ROLE;
  ASSERT (SELECT assigned_driver_id = c AND status = 'accepted' FROM app.bookings WHERE id = target_booking);
  ASSERT (SELECT count(*) = 1 FROM app.shares WHERE booking_id = target_booking AND status = 'accepted');
  ASSERT (SELECT status = 'expired' FROM app.shares WHERE id = offer_id);
  ASSERT (SELECT count(*) = 1 FROM app.audit_logs WHERE entity_id = offer_id AND action = 'dispatch.offer_expired');
  ASSERT (SELECT count(*) = 1 FROM app.notifications WHERE share_id = offer_id AND kind = 'new_offer' AND read_at IS NOT NULL);
  ASSERT NOT EXISTS (SELECT 1 FROM app.ledger_transactions WHERE booking_id = target_booking);
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
