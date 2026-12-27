DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';
  b uuid := '22222222-2222-2222-2222-222222222222';
  cl uuid := gen_random_uuid(); bk uuid; sh uuid; n int; r record; t text;
  now_ts timestamptz := '2026-12-18T17:00:00Z';  -- 18 h à Paris, le 18/12
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name) VALUES (cl, a, 'Client fictif');
  -- Demain (19/12) : deux courses de A (07:30 et 15:00), une troisième partagée et prise par B ; après-demain : une de A
  FOR n IN 1..4 LOOP
    INSERT INTO app.bookings (owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at)
    VALUES (a, cl, 'draft', 'Gare', 'Aéroport', CASE n WHEN 1 THEN '2026-12-19T06:30:00Z' WHEN 2 THEN '2026-12-19T14:00:00Z'
                                                       WHEN 3 THEN '2026-12-19T10:00:00Z' ELSE '2026-12-20T09:00:00Z' END::timestamptz)
    RETURNING id INTO bk;
    INSERT INTO app.price_versions (booking_id, total_cents, created_by) VALUES (bk, 5000, a);
    UPDATE app.bookings SET price_version_id = (SELECT id FROM app.price_versions WHERE booking_id = bk), status = 'confirmed' WHERE id = bk;
    IF n = 3 THEN
      INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp) VALUES (bk, a, b, 1000) RETURNING id INTO sh;
      PERFORM set_config('app.user_id', b::text, true);
      PERFORM app.accept_share(sh);
    END IF;
  END LOOP;
  -- Pièces de A : carte VTC expire dans 5 jours ; assurance dans 20 jours ; permis non validé qui expire demain
  INSERT INTO app.driver_documents (driver_id, kind, storage_key, mime, expires_on, status)
  VALUES (a, 'carte_vtc', 'documents-chauffeur/' || a || '/1.pdf', 'application/pdf', '2026-12-23', 'approved'),
         (a, 'assurance_rc', 'documents-chauffeur/' || a || '/2.pdf', 'application/pdf', '2027-01-07', 'approved'),
         (a, 'permis', 'documents-chauffeur/' || a || '/3.pdf', 'application/pdf', '2026-12-19', 'submitted');

  SELECT * INTO r FROM app.send_daily_reminders(now_ts);
  ASSERT r.rides_reminders >= 2 AND r.document_reminders = 2, format('Premier passage : %s', r);  -- >= : la base de test peut avoir d'autres courses demain
  SELECT body INTO t FROM app.notifications WHERE recipient_id = a AND title = 'Demain : 2 courses';
  ASSERT t = 'Première prise en charge à 07:30', format('A : %s', t);
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = b AND title = 'Demain : 1 course' AND body = 'Première prise en charge à 11:00';
  ASSERT n = 1, 'B, qui roule la course partagée, n''est pas prévenu';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND title = 'Pièce à renouveler' AND body = 'Carte professionnelle VTC expire le 23/12/2026';
  ASSERT n = 1, 'Rappel à 7 jours absent';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND body LIKE 'Permis%'; ASSERT n = 0, 'Pièce non validée rappelée';

  -- Deuxième passage le même soir : rien en double
  SELECT * INTO r FROM app.send_daily_reminders(now_ts);
  ASSERT r.rides_reminders = 0 AND r.document_reminders = 0, format('Doublons : %s', r);

  -- Le jour de l'expiration de la carte : rappel « expirée », une seule fois
  SELECT * INTO r FROM app.send_daily_reminders('2026-12-23T17:00:00Z');
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND title = 'Pièce expirée'; ASSERT n = 1, 'Pièce expirée non signalée';

  -- app_user ne peut ni appeler la fonction ni lire le registre des rappels
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  BEGIN PERFORM 1 FROM app.reminders_sent; RAISE EXCEPTION 'registre lisible'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM app.send_daily_reminders(now_ts); RAISE EXCEPTION 'appel permis'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  RESET ROLE;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
