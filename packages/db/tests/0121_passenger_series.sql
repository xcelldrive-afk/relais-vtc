-- Test : trajets répétés par le passager. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  d uuid := 'a1210000-0000-4000-8000-00000000000a'; z uuid := 'a1210000-0000-4000-8000-00000000000b'; me uuid := 'a1210000-0000-4000-8000-00000000000c'; other uuid := 'a1210000-0000-4000-8000-00000000000d';
  sid uuid := 'a1210000-0000-4000-8000-000000000001'; fp text := repeat('a', 64); base jsonb; rides jsonb; bk uuid; ref text; r record; n int; failed boolean; k text; t timestamptz := date_trunc('hour', now()) + interval '3 days';
BEGIN
  DELETE FROM app.email_queue; DELETE FROM app.notifications;
  INSERT INTO app.profiles (id, display_name, email) VALUES (d, 'Chauffeur fictif', 'd@example.test'), (z, 'Autre fictif', 'z@example.test');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (d, 'fictif-121', 'Fictif 121', 'verified'), (z, 'fictif-121-z', 'Fictif Z', 'verified');
  INSERT INTO app.vehicles (driver_id, make, model, seats) VALUES (d, 'Marque', 'Modèle', 4);
  base := jsonb_build_object('slug', 'fictif-121', 'clientName', 'Client Fictif', 'phone', '+33600000121', 'email', 'client@example.test',
    'pickupLabel', 'Gare de Nantes', 'pickupLon', -1.54, 'pickupLat', 47.21, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.60, 'dropoffLat', 47.15,
    'pickupAt', t, 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 16000, 'durationS', 1800, 'instantOk', true);
  SELECT q.booking_id, q.reference INTO bk, ref FROM app.public_booking_request(base) q;
  INSERT INTO app.passenger_booking_accounts (booking_id, passenger_user_id) VALUES (bk, me);
  DELETE FROM app.email_queue; DELETE FROM app.notifications;
  -- Lecture : son passager seulement
  PERFORM set_config('app.user_id', me::text, true); SET LOCAL ROLE app_user;
  SELECT * INTO r FROM app.passenger_repeat_source(ref); ASSERT r.slug = 'fictif-121' AND r.phone = '+33600000121' AND r.passengers = 2 AND r.booked = ARRAY[t], 'Course à répéter';
  failed := false; BEGIN PERFORM 1 FROM app.booking_series; EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Table lisible';
  failed := false; BEGIN PERFORM app.public_booking_series(sid, me, fp, ref, '[]'); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Écriture hors serveur';
  failed := false; BEGIN PERFORM app.series_rides(bk); EXCEPTION WHEN insufficient_privilege THEN failed := true; END; ASSERT failed, 'Dates hors serveur';
  PERFORM set_config('app.user_id', other::text, true); SELECT count(*) INTO n FROM app.passenger_repeat_source(ref); ASSERT n = 0, 'Course d''un autre';
  RESET ROLE;
  -- Dix courses, au-delà de la limite de cinq ; la quatrième tombe sur une heure prise et attend le chauffeur
  UPDATE app.bookings SET pickup_at = pickup_at WHERE id = bk;
  INSERT INTO app.unavailabilities (driver_id, starts_at, ends_at) VALUES (d, t + interval '28 days' - interval '1 hour', t + interval '28 days' + interval '2 hours');
  SELECT jsonb_agg(base || jsonb_build_object('pickupAt', t + i * interval '7 days', 'totalCents', 5000 + i) ORDER BY i) INTO rides FROM generate_series(1, 10) i;
  SELECT count(*), count(*) FILTER (WHERE q.instant) INTO r FROM app.public_booking_series(sid, me, fp, ref, rides) q; ASSERT r.count = 10, 'Dix courses';
  SELECT count(*) FILTER (WHERE b.status = 'confirmed') AS ok, count(*) FILTER (WHERE b.status = 'draft') AS wait INTO r FROM app.booking_series s JOIN app.bookings b ON b.id = s.booking_id WHERE s.series_id = sid;
  ASSERT r.ok = 9 AND r.wait = 1, format('Confirmées : %s, en attente : %s', r.ok, r.wait);
  SELECT count(DISTINCT pv.total_cents) INTO n FROM app.booking_series s JOIN app.price_versions pv ON pv.booking_id = s.booking_id WHERE s.series_id = sid; ASSERT n = 10, 'Un prix figé par course';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = d; ASSERT n = 1, format('Un seul avis, reçu %s', n);
  ASSERT EXISTS (SELECT 1 FROM app.notifications WHERE recipient_id = d AND title LIKE '%10 courses' AND body LIKE '%1 à confirmer'), 'Texte de l''avis';
  SELECT string_agg(q.kind, ',' ORDER BY q.kind) INTO k FROM app.claim_email_batch() q; ASSERT k = 'client_series,driver_series', format('E-mails : %s', k);
  SELECT count(*), count(*) FILTER (WHERE q.confirmed) AS ok INTO r FROM app.series_rides((SELECT s.booking_id FROM app.booking_series s WHERE s.series_id = sid AND s.position = 1)) q; ASSERT r.count = 10 AND r.ok = 9, 'Dates de l''e-mail';
  ASSERT (SELECT count(*) FROM app.passenger_booking_accounts WHERE passenger_user_id = me) = 11, 'Dans Mes trajets';
  -- Reçu d'une série : toutes les courses doivent appartenir au même passager authentifié.
  SELECT count(*)::int INTO n FROM app.booking_series s LEFT JOIN app.passenger_booking_accounts a ON a.booking_id=s.booking_id WHERE s.series_id=sid
  HAVING count(*) BETWEEN 1 AND 12 AND count(*) FILTER (WHERE a.passenger_user_id=me)=count(*) AND min(s.created_at)>=now()-interval '24 hours';
  ASSERT n=10,'Reçu exact du compte';
  SELECT count(*)::int INTO n FROM app.booking_series s LEFT JOIN app.passenger_booking_accounts a ON a.booking_id=s.booking_id WHERE s.series_id=sid
  HAVING count(*) BETWEEN 1 AND 12 AND count(*) FILTER (WHERE a.passenger_user_id=other)=count(*) AND min(s.created_at)>=now()-interval '24 hours';
  ASSERT n IS NULL,'Reçu visible par un autre compte';
  UPDATE app.passenger_booking_accounts a SET passenger_user_id=other FROM app.booking_series s WHERE a.booking_id=s.booking_id AND s.series_id=sid AND s.position=1;
  SELECT count(*)::int INTO n FROM app.booking_series s LEFT JOIN app.passenger_booking_accounts a ON a.booking_id=s.booking_id WHERE s.series_id=sid
  HAVING count(*) BETWEEN 1 AND 12 AND count(*) FILTER (WHERE a.passenger_user_id=me)=count(*) AND min(s.created_at)>=now()-interval '24 hours';
  ASSERT n IS NULL,'Reçu partiel accepté alors que la série est mixte';
  UPDATE app.passenger_booking_accounts a SET passenger_user_id=me FROM app.booking_series s WHERE a.booking_id=s.booking_id AND s.series_id=sid AND s.position=1;
  UPDATE app.booking_series SET created_at=now()-interval '25 hours' WHERE series_id=sid;
  SELECT count(*)::int INTO n FROM app.booking_series s LEFT JOIN app.passenger_booking_accounts a ON a.booking_id=s.booking_id WHERE s.series_id=sid
  HAVING count(*) BETWEEN 1 AND 12 AND count(*) FILTER (WHERE a.passenger_user_id=me)=count(*) AND min(s.created_at)>=now()-interval '24 hours';
  ASSERT n IS NULL,'Reçu ancien affiché';
  UPDATE app.booking_series SET created_at=now() WHERE series_id=sid;
  ASSERT COALESCE(current_setting('app.series', true), '') = '', 'Mode série refermé';
  -- Double envoi : les mêmes ; autre contenu ou autre compte : refus
  SELECT count(*) INTO n FROM app.public_booking_series(sid, me, fp, ref, rides); ASSERT n = 10 AND (SELECT count(*) FROM app.booking_series WHERE series_id = sid) = 10, 'Double envoi';
  failed := false; BEGIN PERFORM app.public_booking_series(sid, me, repeat('b', 64), ref, rides); EXCEPTION WHEN SQLSTATE 'P4090' THEN failed := true; END; ASSERT failed, 'Contenu changé';
  failed := false; BEGIN PERFORM app.public_booking_series(sid, other, fp, ref, rides); EXCEPTION WHEN SQLSTATE 'P4090' THEN failed := true; END; ASSERT failed, 'Autre compte';
  failed := false; BEGIN PERFORM app.public_booking_series(gen_random_uuid(), other, fp, ref, rides); EXCEPTION WHEN SQLSTATE 'P0002' THEN failed := true; END; ASSERT failed, 'Course d''un autre à répéter';
  -- Une date refusée : rien n'est créé. Autre chauffeur glissé dans la liste : refusé.
  SELECT count(*) INTO n FROM app.bookings;
  failed := false; BEGIN PERFORM app.public_booking_series(gen_random_uuid(), me, fp, ref, jsonb_build_array(base || jsonb_build_object('pickupAt', t + interval '90 days'), base || jsonb_build_object('pickupAt', now()))); EXCEPTION WHEN SQLSTATE 'P0001' THEN failed := true; END; ASSERT failed, 'Date passée';
  failed := false; BEGIN PERFORM app.public_booking_series(gen_random_uuid(), me, fp, ref, jsonb_build_array(base || jsonb_build_object('pickupAt', t + interval '90 days', 'slug', 'fictif-121-z'))); EXCEPTION WHEN SQLSTATE '22023' THEN failed := true; END; ASSERT failed, 'Autre chauffeur';
  failed := false; BEGIN PERFORM app.public_booking_series(gen_random_uuid(), me, fp, ref, (SELECT jsonb_agg(base) FROM generate_series(1, 13))); EXCEPTION WHEN SQLSTATE '22023' THEN failed := true; END; ASSERT failed, 'Treize courses';
  ASSERT (SELECT count(*) FROM app.bookings) = n, 'Rien à moitié';
  -- Trois séries par jour ; la limite ordinaire de cinq demandes ne compte pas les séries
  PERFORM app.public_booking_series(gen_random_uuid(), me, fp, ref, jsonb_build_array(base || jsonb_build_object('pickupAt', t + interval '100 days')));
  PERFORM app.public_booking_series(gen_random_uuid(), me, fp, ref, jsonb_build_array(base || jsonb_build_object('pickupAt', t + interval '101 days')));
  failed := false; BEGIN PERFORM app.public_booking_series(gen_random_uuid(), me, fp, ref, jsonb_build_array(base || jsonb_build_object('pickupAt', t + interval '102 days'))); EXCEPTION WHEN SQLSTATE 'P0001' THEN failed := true; END; ASSERT failed, 'Quatrième série';
  FOR i IN 1..4 LOOP PERFORM app.public_booking_request(base || jsonb_build_object('pickupAt', t + interval '1 day' * (110 + i))); END LOOP;
  failed := false; BEGIN PERFORM app.public_booking_request(base || jsonb_build_object('pickupAt', t + interval '120 days')); EXCEPTION WHEN SQLSTATE 'P0001' THEN failed := true; END; ASSERT failed, 'Sixième demande simple';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
