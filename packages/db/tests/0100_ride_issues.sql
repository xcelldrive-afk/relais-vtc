-- Test : problème signalé sur une course. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1000000-0000-4000-8000-00000000000a'; b uuid := 'a1000000-0000-4000-8000-00000000000b'; z uuid := 'a1000000-0000-4000-8000-00000000000c'; adm uuid := 'a1000000-0000-4000-8000-00000000000d';
  bk uuid; tok text; r record; n int; msg text; f text; sh uuid;
BEGIN
  DELETE FROM app.email_queue; DELETE FROM app.notifications;
  INSERT INTO app.profiles (id, display_name, email, role) VALUES (a, 'A fictif', 'a@example.test', 'driver'), (b, 'B fictif', 'b@example.test', 'driver'), (z, 'Z fictif', 'z@example.test', 'driver'), (adm, 'Admin fictif', 'x@example.test', 'admin');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-100-a', 'Fictif A', 'verified'), (b, 'fictif-100-b', 'Fictif B', 'verified'), (z, 'fictif-100-z', 'Fictif Z', 'verified');
  SELECT booking_id INTO bk FROM app.public_booking_request(jsonb_build_object('slug', 'fictif-100-a', 'clientName', 'Client Fictif', 'phone', '+33600000100', 'email', 'client@example.test',
    'pickupLabel', 'Départ', 'pickupLon', -1.55, 'pickupLat', 47.21, 'dropoffLabel', 'Arrivée', 'dropoffLon', -1.61, 'dropoffLat', 47.15,
    'pickupAt', now() + interval '1 day', 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 9000, 'durationS', 1800));
  SELECT tracking_token INTO tok FROM app.bookings WHERE id = bk;

  -- 1. Avant l'heure : rien à signaler, le chauffeur se joint directement
  SELECT * INTO r FROM app.public_ride_issue(tok); ASSERT NOT r.can_write AND r.kind IS NULL AND r.messages = '[]'::jsonb, 'Ouvert trop tôt';
  BEGIN PERFORM app.public_write_issue(tok, 'other', 'Bonjour'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Signalement avant la course';

  PERFORM set_config('app.user_id', a::text, true); PERFORM app.set_booking_status(bk, 'confirmed');
  INSERT INTO app.shares (booking_id, from_driver_id, to_driver_id, commission_bp, expires_at) VALUES (bk, a, b, 1000, now() + interval '1 hour') RETURNING id INTO sh;
  PERFORM set_config('app.user_id', b::text, true); PERFORM app.accept_share(sh);
  ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET pickup_at = now() - interval '2 hours' WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  DELETE FROM app.email_queue; DELETE FROM app.notifications;

  -- 2. Chauffeur non venu : le détenteur seul est prévenu, l'aide est ouverte tout de suite
  BEGIN PERFORM app.public_write_issue(tok, 'pirate', 'Bonjour'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Motif inconnu';
  BEGIN PERFORM app.public_write_issue(tok, 'other', ' '); msg := 'accepté'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Message vide';
  PERFORM app.public_write_issue(tok, 'driver_absent', 'Personne à l''adresse.');
  SELECT count(*) INTO n FROM app.notifications WHERE title = 'Problème signalé' AND recipient_id = a AND link LIKE '/espace/courses/%#probleme' AND body NOT LIKE '%Personne%'; ASSERT n = 1, 'Détenteur prévenu';
  SELECT count(*) INTO n FROM app.notifications; ASSERT n = 1, 'Collègue prévenu à tort';
  SELECT * INTO r FROM app.public_ride_issue(tok); ASSERT r.can_write AND r.can_escalate AND r.status = 'open' AND NOT r.escalated, 'Aide immédiate';
  SET LOCAL ROLE app_user;
  SELECT count(*) INTO n FROM app.my_ride_issue(bk); ASSERT n = 0, 'Le collègue lit un dossier qui n''est pas un objet oublié';
  BEGIN PERFORM app.answer_ride_issue(bk, 'Bonjour'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Réponse du collègue';
  PERFORM set_config('app.user_id', a::text, true);
  SELECT count(*) INTO n FROM app.my_open_issues() WHERE booking_id = bk; ASSERT n = 1, 'Accueil du détenteur';
  SELECT * INTO r FROM app.my_ride_issue(bk); ASSERT r.messages->0->>'body' = 'Personne à l''adresse.' AND r.messages->0->>'author' = 'client', 'Message lu';

  -- 3. E-mails : une ligne par destinataire, même si l'heure de la course est passée
  RESET ROLE; SELECT * INTO r FROM app.claim_email_batch(); ASSERT r.kind = 'driver_issue' AND r.to_email = 'a@example.test' AND r.pickup_address IS NULL, 'E-mail au chauffeur';
  SET LOCAL ROLE app_user; PERFORM app.answer_ride_issue(bk, 'Je vous rappelle tout de suite.');
  SELECT count(*) INTO n FROM app.my_open_issues(); ASSERT n = 0, 'Répondu mais encore en attente';
  RESET ROLE; SELECT count(*) INTO n FROM app.claim_email_batch() c WHERE c.kind = 'client_issue_answer' AND c.to_email = 'client@example.test'; ASSERT n = 1, 'E-mail au client';

  -- 4. XCELL : rien avant la demande du client, puis réponse et clôture
  PERFORM set_config('app.user_id', adm::text, true); SET LOCAL ROLE app_user;
  ASSERT app.admin_issues_pending() = 0, 'Dossier visible sans demande du client'; SELECT count(*) INTO n FROM app.admin_ride_issues() WHERE booking_id = bk; ASSERT n = 0, 'Lecture sans demande';
  BEGIN PERFORM app.admin_answer_issue(bk, 'Bonjour', false); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Intervention sans demande';
  RESET ROLE; PERFORM app.public_issue_step(tok, 'escalate');
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = adm AND title = 'Aide demandée sur une course' AND link = '/admin/problemes'; ASSERT n = 1, 'Administrateur prévenu';
  BEGIN PERFORM app.public_issue_step(tok, 'escalate'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Aide demandée deux fois';
  SET LOCAL ROLE app_user; ASSERT app.admin_issues_pending() = 1, 'Compteur';
  SELECT * INTO r FROM app.admin_ride_issues() WHERE booking_id = bk; ASSERT r.owner_company = 'Fictif A' AND r.driver_company = 'Fictif B' AND jsonb_array_length(r.messages) = 2, 'Dossier complet';
  PERFORM app.admin_answer_issue(bk, 'Nous avons vérifié avec le chauffeur.', true); ASSERT app.admin_issues_pending() = 0, 'Clôture';
  BEGIN PERFORM app.admin_answer_issue(bk, 'Encore', false); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0001' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Réponse sur un dossier réglé';
  PERFORM set_config('app.user_id', z::text, true);
  SELECT count(*) INTO n FROM app.my_ride_issue(bk); ASSERT n = 0, 'Autre chauffeur';
  FOREACH f IN ARRAY ARRAY['SELECT * FROM app.admin_ride_issues()', 'SELECT app.admin_issues_pending()'] LOOP
    BEGIN EXECUTE f; msg := 'accepté'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', f; END LOOP;

  -- 5. Nouveau dossier après clôture : objet oublié, le collègue qui a roulé est prévenu et répond
  RESET ROLE; DELETE FROM app.notifications; PERFORM app.public_write_issue(tok, 'lost_item', 'J''ai laissé une écharpe grise.');
  SELECT count(*) INTO n FROM app.notifications WHERE title = 'Problème signalé' AND recipient_id IN (a, b); ASSERT n = 2, 'Collègue non prévenu';
  SELECT * INTO r FROM app.public_ride_issue(tok); ASSERT r.kind = 'lost_item' AND NOT r.escalated AND NOT r.can_escalate, 'Nouveau dossier : aide après 24 h';
  UPDATE app.ride_issues SET waiting_since = now() - interval '25 hours' WHERE booking_id = bk; SELECT * INTO r FROM app.public_ride_issue(tok); ASSERT r.can_escalate, 'Aide après 24 h';
  PERFORM set_config('app.user_id', b::text, true); SET LOCAL ROLE app_user; PERFORM app.answer_ride_issue(bk, 'Je l''ai retrouvée.');
  RESET ROLE; SELECT * INTO r FROM app.public_ride_issue(tok); ASSERT r.status = 'answered' AND r.messages->-1->>'company' = 'Fictif B', 'Réponse du collègue';
  PERFORM app.public_issue_step(tok, 'resolved'); SELECT status INTO msg FROM app.ride_issues WHERE booking_id = bk; ASSERT msg = 'resolved', 'Réglé par le client';
  FOR n IN 1..4 LOOP PERFORM app.public_write_issue(tok, 'other', 'Message ' || n); END LOOP;
  BEGIN PERFORM app.public_write_issue(tok, 'other', 'Septième'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0100' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Pas de limite de messages';
  -- 30 jours
  UPDATE app.ride_issues SET status = 'resolved' WHERE booking_id = bk; ALTER TABLE app.bookings DISABLE TRIGGER USER; UPDATE app.bookings SET pickup_at = now() - interval '31 days' WHERE id = bk; ALTER TABLE app.bookings ENABLE TRIGGER USER;
  SELECT * INTO r FROM app.public_ride_issue(tok); ASSERT NOT r.can_write, 'Signalement après 30 jours';
  BEGIN PERFORM app.public_write_issue('inconnu', 'other', 'Bonjour'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Jeton inconnu';

  FOREACH f IN ARRAY ARRAY['app.public_ride_issue(text)', 'app.public_write_issue(text,text,text)', 'app.public_issue_step(text,text)', 'app.add_issue_answer(uuid,text,text,boolean)', 'app.ride_issue_thread(uuid)', 'app.tell_admins_issue(uuid)', 'app.claim_email_batch(int)', 'app.claim_push_batch(int)'] LOOP
    ASSERT NOT has_function_privilege('app_user', f, 'EXECUTE'), f || ' ouverte';
  END LOOP;
  ASSERT NOT has_table_privilege('app_user', 'app.ride_issues', 'SELECT') AND NOT has_table_privilege('app_user', 'app.ride_issue_messages', 'SELECT'), 'Tables lisibles';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
