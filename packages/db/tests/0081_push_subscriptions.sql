-- Données fictives ; TESTS_OK annule tout.
DO $test$
DECLARE a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); sa uuid; sb uuid; n int; refused boolean;
  ep text := 'https://fcm.googleapis.com/fcm/send/fictif'; k text := repeat('k', 87); s text := repeat('s', 22);
BEGIN
  INSERT INTO app.profiles (id, display_name, role) VALUES (a, 'Chauffeur A', 'driver'), (b, 'Chauffeur B', 'driver');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'push-a-' || substr(a::text,1,8), 'Fictive A', 'verified'), (b, 'push-b-' || substr(b::text,1,8), 'Fictive B', 'verified');
  PERFORM set_config('app.user_id', a::text, true);
  SET LOCAL ROLE app_user;
  sa := app.push_subscribe(ep, k, s);
  refused := false;
  BEGIN PERFORM 1 FROM app.push_subscriptions; EXCEPTION WHEN insufficient_privilege THEN refused := true; END;
  ASSERT refused, 'Abonnements lisibles directement';
  refused := false;
  BEGIN PERFORM 1 FROM app.claim_push_batch(10); EXCEPTION WHEN insufficient_privilege THEN refused := true; END;
  ASSERT refused, 'File d''envoi ouverte aux chauffeurs';
  PERFORM set_config('app.user_id', b::text, true);
  PERFORM app.push_unsubscribe(sa);
  sb := app.push_subscribe(ep || '-b', k, s);
  RESET ROLE;
  ASSERT EXISTS (SELECT 1 FROM app.push_subscriptions WHERE id = sa), 'Un autre chauffeur retire un appareil';
  INSERT INTO app.notifications (recipient_id, kind, title, body) VALUES (a, 'new_offer', 'T', 'C'), (a, 'driver_verified', 'T', 'C');
  INSERT INTO app.notifications (recipient_id, kind, title, body, created_at) VALUES (a, 'new_offer', 'Ancienne', 'C', now() - interval '1 hour');
  SELECT count(*) INTO n FROM app.claim_push_batch(10) WHERE endpoint LIKE ep || '%';
  ASSERT n = 1, 'Mauvais nombre d''envois : ' || n;
  SELECT count(*) INTO n FROM app.claim_push_batch(10);
  ASSERT n = 0, 'Envoi en double';
  PERFORM set_config('app.user_id', b::text, true);
  SET LOCAL ROLE app_user;
  ASSERT app.push_subscribe(ep, k, s) = sa, 'Appareil dupliqué';
  RESET ROLE;
  ASSERT (SELECT driver_id FROM app.push_subscriptions WHERE id = sa) = b, 'Appareil resté à l''ancien compte';
  PERFORM app.push_forget(ep);
  ASSERT NOT EXISTS (SELECT 1 FROM app.push_subscriptions WHERE endpoint = ep), 'Appareil périmé gardé';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
