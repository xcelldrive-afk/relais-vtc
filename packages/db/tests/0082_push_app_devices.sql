-- Données fictives ; TESTS_OK annule tout.
DO $test$
DECLARE a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); sa uuid; n int; refused boolean; q text;
  t text := 'ExponentPushToken[fictif_0123456789-ab]';
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'Chauffeur A', 'driver'), (b, 'Chauffeur B', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'app-a-' || substr(a::text,1,8), 'Fictive A', 'verified'), (b, 'app-b-' || substr(b::text,1,8), 'Fictive B', 'verified');
  PERFORM set_config('app.user_id', a::text, true);
  SET LOCAL ROLE app_user;
  sa := app.push_subscribe_app(t);
  ASSERT app.push_subscribe_app(t) = sa, 'Appareil dupliqué';
  FOREACH q IN ARRAY ARRAY['SELECT app.push_subscribe_app(''https://fcm.googleapis.com/x'')', 'SELECT app.push_subscribe_app(''ExponentPushToken[court]'')',
    'SELECT app.push_subscribe_app(NULL)', 'SELECT app.push_ticket(''x'', ''y'')', 'SELECT * FROM app.claim_push_tickets()'] LOOP
    refused := false;
    BEGIN EXECUTE q; EXCEPTION WHEN insufficient_privilege OR check_violation OR invalid_parameter_value THEN refused := true; END;
    ASSERT refused, 'Accepté : ' || q;
  END LOOP;
  -- Un appareil de navigateur garde ses clés obligatoires et marche toujours.
  PERFORM app.push_subscribe('https://fcm.googleapis.com/fcm/send/fictif', repeat('k', 87), repeat('s', 22));
  refused := false;
  BEGIN PERFORM app.push_subscribe('https://fcm.googleapis.com/fcm/send/sans-cle', NULL, NULL); EXCEPTION WHEN check_violation THEN refused := true; END;
  ASSERT refused, 'Navigateur sans clés accepté';
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.push_unsubscribe(sa);
  RESET ROLE;
  ASSERT EXISTS (SELECT 1 FROM app.push_subscriptions WHERE id = sa), 'Un autre chauffeur retire un appareil';
  INSERT INTO app.notifications (recipient_id, kind, title, body) VALUES (a, 'new_offer', 'T', 'C');
  SELECT count(*) INTO n FROM app.claim_push_batch(10);
  ASSERT n = 2, 'Appli et navigateur attendus : ' || n;
  -- Accusés : pas avant 15 minutes, une seule fois, le premier envoi n'est pas remplacé.
  PERFORM app.push_ticket(t, 'recu-1'); PERFORM app.push_ticket(t, 'recu-2');
  ASSERT NOT EXISTS (SELECT 1 FROM app.claim_push_tickets()), 'Accusé rendu trop tôt';
  UPDATE app.push_subscriptions SET ticket_at = now() - interval '16 minutes' WHERE id = sa;
  ASSERT (SELECT ticket FROM app.claim_push_tickets()) = 'recu-1', 'Mauvais accusé';
  ASSERT NOT EXISTS (SELECT 1 FROM app.claim_push_tickets()), 'Accusé rendu deux fois';
  -- Changement de compte sur le même téléphone.
  SET LOCAL ROLE app_user;
  ASSERT app.push_subscribe_app(t) = sa, 'Appareil dupliqué au changement de compte';
  RESET ROLE;
  ASSERT (SELECT driver_id FROM app.push_subscriptions WHERE id = sa) = b, 'Appareil resté à l''ancien compte';
  PERFORM app.push_forget(t);
  ASSERT NOT EXISTS (SELECT 1 FROM app.push_subscriptions WHERE id = sa), 'Appareil périmé gardé';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
