-- Test : abonnement à l'agenda (lien iCal) — données fictives.
-- À lancer sur une branche de test, jamais sur main. Résultat attendu : ERROR TESTS_OK (tout est annulé).
DO $test$
DECLARE
  a uuid := '11111111-1111-1111-1111-111111111111';  -- détenteur
  b uuid := '22222222-2222-2222-2222-222222222222';  -- collègue qui roule la course partagée
  c uuid := '33333333-3333-3333-3333-333333333333';  -- autre chauffeur
  x uuid := '44444444-4444-4444-4444-444444444444';  -- compte sans fiche chauffeur
  cl uuid := gen_random_uuid(); cl3 uuid := gen_random_uuid();
  bk1 uuid := gen_random_uuid(); bk2 uuid := gen_random_uuid(); bk3 uuid := gen_random_uuid();
  bk4 uuid := gen_random_uuid(); bk5 uuid := gen_random_uuid();
  tok text; tok2 text; tokb text; t text; n int; failed boolean; r record;
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'A (test)', 'driver'), (b, 'B (test)', 'driver'), (c, 'C (test)', 'driver'), (x, 'X (test)', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'test-a', 'Société A', 'verified'), (b, 'test-b', 'Société B', 'verified'), (c, 'test-c', 'Société C', 'verified');
  INSERT INTO app.clients (id, owner_driver_id, full_name, phone) VALUES (cl, a, 'Client fictif', '+33600000001'), (cl3, c, 'Client de C', NULL);
  INSERT INTO app.bookings (id, owner_driver_id, client_id, status, pickup_address, dropoff_address, pickup_at) VALUES
    (bk1, a, cl, 'draft', 'Gare', 'Aéroport', now() + interval '1 day'),
    (bk2, a, cl, 'draft', 'Hôtel', 'Gare', now() + interval '2 days'),
    (bk3, a, cl, 'draft', 'Annulée', 'Annulée', now() + interval '3 days'),
    (bk4, c, cl3, 'draft', 'Ailleurs', 'Ailleurs', now() + interval '1 day'),
    (bk5, a, cl, 'draft', 'Ancienne', 'Ancienne', now() - interval '40 days');
  INSERT INTO app.price_versions (booking_id, total_cents, duration_s, created_by)
    SELECT id, 7000, CASE WHEN id = bk1 THEN 1800 END, owner_driver_id FROM app.bookings WHERE id IN (bk1, bk2, bk3, bk4, bk5);
  UPDATE app.bookings bb SET price_version_id = pv.id FROM app.price_versions pv WHERE pv.booking_id = bb.id AND bb.id IN (bk1, bk2, bk3, bk4, bk5);
  UPDATE app.bookings SET status = 'confirmed' WHERE id IN (bk1, bk2, bk4, bk5);
  UPDATE app.bookings SET status = 'cancelled' WHERE id = bk3;
  UPDATE app.bookings SET status = 'accepted', assigned_driver_id = b WHERE id = bk2;

  -- 1. Création par le chauffeur : jeton de 43 caractères, seule l'empreinte est gardée
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  tok := app.create_calendar_feed();
  ASSERT tok ~ '^[A-Za-z0-9_-]{43}$', format('Jeton : %s', tok);
  SELECT count(*) INTO n FROM app.calendar_feed_state(); ASSERT n = 1, 'État du lien absent';

  -- 2. Le chauffeur ne lit ni la table ni le flux directement
  failed := false;
  BEGIN PERFORM 1 FROM app.calendar_feeds; EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user lit la table des liens';
  failed := false;
  BEGIN PERFORM * FROM app.calendar_feed_rides(tok); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'app_user lit le flux';

  -- 3. Compte sans fiche chauffeur : refus
  PERFORM set_config('app.user_id', x::text, true);
  failed := false;
  BEGIN PERFORM app.create_calendar_feed(); EXCEPTION WHEN insufficient_privilege THEN failed := true; END;
  ASSERT failed, 'Lien créé sans fiche chauffeur';

  PERFORM set_config('app.user_id', b::text, true);
  tokb := app.create_calendar_feed();
  RESET ROLE;

  SELECT count(*) INTO n FROM app.calendar_feeds WHERE driver_id = a AND token_hash = public.digest(tok, 'sha256');
  ASSERT n = 1, 'Empreinte absente';

  -- 4. Flux du détenteur : ses courses à venir et récentes, sans annulée, ni ancienne, ni celles des autres
  SELECT string_agg(reference, ',' ORDER BY pickup_at) INTO t FROM app.calendar_feed_rides(tok);
  ASSERT t = (SELECT string_agg(reference, ',' ORDER BY pickup_at) FROM app.bookings WHERE id IN (bk1, bk2)), format('Courses : %s', t);
  SELECT * INTO r FROM app.calendar_feed_rides(tok) WHERE id = bk1;
  ASSERT r.client_name = 'Client fictif' AND r.driven_by_me AND r.duration_s = 1800, format('Course 1 : %s', r);
  SELECT * INTO r FROM app.calendar_feed_rides(tok) WHERE id = bk2;
  ASSERT NOT r.driven_by_me AND r.duration_s IS NULL, format('Course confiée : %s', r);
  SELECT count(*) INTO n FROM app.calendar_feeds WHERE driver_id = a AND last_read_at IS NOT NULL;
  ASSERT n = 1, 'Dernière lecture non notée';

  -- 5. Flux du collègue : la course acceptée, sans le nom du client du détenteur
  SELECT count(*) INTO n FROM app.calendar_feed_rides(tokb); ASSERT n = 1, format('%s courses pour le collègue', n);
  SELECT * INTO r FROM app.calendar_feed_rides(tokb);
  ASSERT r.id = bk2 AND r.client_name IS NULL AND r.driven_by_me, format('Collègue : %s', r);

  -- 6. Jeton inconnu : rien
  SELECT count(*) INTO n FROM app.calendar_feed_rides('inconnu'); ASSERT n = 0, 'Jeton inconnu accepté';

  -- 7. Nouveau lien : l'ancien ne marche plus ; révocation : plus rien
  SET LOCAL ROLE app_user;
  PERFORM set_config('app.user_id', a::text, true);
  tok2 := app.create_calendar_feed();
  RESET ROLE;
  ASSERT tok2 <> tok, 'Même jeton';
  SELECT count(*) INTO n FROM app.calendar_feed_rides(tok); ASSERT n = 0, 'Ancien lien encore actif';
  SELECT count(*) INTO n FROM app.calendar_feed_rides(tok2); ASSERT n = 2, 'Nouveau lien inactif';
  SET LOCAL ROLE app_user;
  PERFORM app.revoke_calendar_feed();
  SELECT count(*) INTO n FROM app.calendar_feed_state(); ASSERT n = 0, 'Lien encore présent';
  RESET ROLE;
  SELECT count(*) INTO n FROM app.calendar_feed_rides(tok2); ASSERT n = 0, 'Lien révoqué encore actif';
  SELECT count(*) INTO n FROM app.audit_logs WHERE actor_id = a AND action IN ('calendar_feed.created', 'calendar_feed.revoked');
  ASSERT n = 3, format('Journal : %s lignes', n);

  RAISE EXCEPTION 'TESTS_OK';
END $test$;
