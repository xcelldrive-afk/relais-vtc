-- Test : demande sans réponse (délais, relance, changement de chauffeur). Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := '93000000-0000-4000-8000-00000000000a'; z uuid := '93000000-0000-4000-8000-00000000000b'; acc uuid := gen_random_uuid();
  t timestamptz := '2027-03-01 10:00+01'; bk uuid; nb app.bookings; tok text; r record; s record; n int; k text; msg text; offer jsonb;
BEGIN
  -- Délais : 1 h ; 15 min si départ dans moins de 3 h ; entre les deux, dès que le départ passe sous 3 h
  ASSERT app.request_answer_by(t, t + interval '1 day') = t + interval '1 hour', 'Une heure';
  ASSERT app.request_answer_by(t, t + interval '2 hours') = t + interval '15 minutes', 'Quinze minutes';
  ASSERT app.request_answer_by(t, t + interval '3 hours 30 minutes') = t + interval '30 minutes', 'Passage sous trois heures';
  ASSERT app.request_answer_by(t, t + interval '4 hours') = t + interval '1 hour', 'Quatre heures';

  DELETE FROM app.email_queue; DELETE FROM app.notifications;
  INSERT INTO app.profiles (id, display_name, email) VALUES (a, 'A fictif', 'a@example.test'), (z, 'Z fictif', 'z@example.test');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-93-a', 'Fictif A', 'verified'), (z, 'fictif-93-z', 'Fictif Z', 'verified');
  SELECT booking_id INTO bk FROM app.public_booking_request(jsonb_build_object('slug', 'fictif-93-a', 'clientName', 'Client Fictif', 'phone', '+33600000093', 'email', 'client@example.test',
    'message', 'Deux valises', 'pickupLabel', 'Départ', 'pickupLon', -1.55, 'pickupLat', 47.21, 'dropoffLabel', 'Arrivée', 'dropoffLon', -1.61, 'dropoffLat', 47.15,
    'pickupAt', now() + interval '1 day', 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 9000, 'durationS', 900));
  INSERT INTO app.passenger_booking_accounts (booking_id, passenger_user_id) VALUES (bk, acc);
  SELECT tracking_token INTO tok FROM app.bookings WHERE id = bk;
  offer := jsonb_build_object('slug', 'fictif-93-z', 'totalCents', 5600, 'distanceM', 9000, 'durationS', 900, 'clientName', 'Pirate', 'phone', '+33611111111');

  -- Avant l'heure : rien au client, pas de changement
  SELECT * INTO s FROM app.public_request_state(tok); ASSERT s.waiting AND NOT s.switchable AND s.switchable_later AND s.answer_by > now(), 'Attente';
  SELECT * INTO r FROM app.follow_unanswered(now() + interval '20 minutes'); ASSERT r.reminded = 0 AND r.told = 0, 'Trop tôt';
  BEGIN PERFORM app.public_switch_driver(tok, offer); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0093' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Changement avant l''heure';
  -- Le chauffeur lit son délai, un collègue non
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  SELECT * INTO r FROM app.my_request_deadline(bk); ASSERT r.answer_by = s.answer_by AND r.can_switch, 'Délai du chauffeur';
  PERFORM set_config('app.user_id', z::text, true); SELECT count(*) INTO n FROM app.my_request_deadline(bk); ASSERT n = 0, 'Délai lu par un collègue';
  RESET ROLE; PERFORM set_config('app.user_id', '', true);
  -- Relance à la moitié, une seule fois
  SELECT * INTO r FROM app.follow_unanswered(now() + interval '31 minutes'); ASSERT r.reminded = 1 AND r.told = 0, 'Relance';
  SELECT * INTO r FROM app.follow_unanswered(now() + interval '32 minutes'); ASSERT r.reminded = 0, 'Relance en double';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND title = 'Un client attend ta réponse' AND body LIKE '%réponds avant%'; ASSERT n = 1, 'Notification de relance';
  -- L'heure passée : message au client, une seule fois
  UPDATE app.bookings SET created_at = now() - interval '61 minutes' WHERE id = bk;
  SELECT * INTO r FROM app.follow_unanswered(); ASSERT r.told = 1, 'Message au client';
  SELECT * INTO r FROM app.follow_unanswered(); ASSERT r.told = 0 AND r.reminded = 0, 'Message en double';
  SELECT string_agg(kind, ',' ORDER BY kind) INTO k FROM app.claim_email_batch(); ASSERT k = 'client_alternatives,client_received,driver_request', format('File : %s', k);

  -- Client rattaché, ou apporté par un partenaire : il reste celui du chauffeur
  INSERT INTO app.client_account_links (client_id, passenger_user_id) SELECT client_id, gen_random_uuid() FROM app.bookings WHERE id = bk;
  SELECT * INTO s FROM app.public_request_state(tok); ASSERT s.waiting AND NOT s.switchable AND NOT s.switchable_later, 'Client rattaché proposé à d''autres';
  DELETE FROM app.client_account_links;

  -- Changement : même trajet, mêmes coordonnées que la première demande, nouveau prix
  BEGIN PERFORM app.public_switch_driver(tok, offer || '{"slug":"fictif-93-a"}'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0093' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Même chauffeur';
  DELETE FROM app.email_queue;
  SELECT * INTO r FROM app.public_switch_driver(tok, offer);
  SELECT * INTO nb FROM app.bookings WHERE tracking_token = r.tracking_token;
  ASSERT nb.owner_driver_id = z AND nb.status = 'draft' AND nb.passengers = 2 AND nb.client_message = 'Deux valises', 'Nouvelle demande';
  SELECT full_name || phone INTO k FROM app.booking_passengers WHERE booking_id = nb.id; ASSERT k = 'Client Fictif+33600000093', format('Coordonnées : %s', k);
  SELECT total_cents INTO n FROM app.price_versions WHERE id = nb.price_version_id; ASSERT n = 5600, 'Prix du nouveau chauffeur';
  ASSERT (SELECT passenger_user_id FROM app.passenger_booking_accounts WHERE booking_id = nb.id) = acc, 'Historique du passager';
  ASSERT (SELECT status FROM app.bookings WHERE id = bk) = 'cancelled', 'Ancienne demande encore ouverte';
  SELECT string_agg(kind, ',' ORDER BY kind) INTO k FROM app.email_queue; ASSERT k = 'client_received,driver_request', format('E-mails après changement : %s', k);
  SELECT * INTO s FROM app.public_request_state(tok); ASSERT NOT s.waiting AND s.replaced_token = nb.tracking_token, 'Lien vers la nouvelle demande';
  -- Même choix envoyé deux fois : une seule nouvelle demande
  ASSERT (SELECT reference FROM app.public_switch_driver(tok, offer)) = nb.reference, 'Doublon';
  SELECT count(*) INTO n FROM app.bookings WHERE owner_driver_id = z; ASSERT n = 1, 'Deux demandes';

  -- Le chauffeur a répondu : plus de changement
  UPDATE app.bookings SET created_at = now() - interval '2 hours' WHERE id = nb.id;
  PERFORM set_config('app.user_id', z::text, true); SET LOCAL ROLE app_user; PERFORM app.set_booking_status(nb.id, 'confirmed'); RESET ROLE;
  BEGIN PERFORM app.public_switch_driver(nb.tracking_token, offer || '{"slug":"fictif-93-a"}'); msg := 'accepté'; EXCEPTION WHEN SQLSTATE 'P0093' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Course confirmée changée';
  SELECT * INTO r FROM app.follow_unanswered(); ASSERT r.reminded = 0 AND r.told = 0, 'Relance après réponse';

  SET LOCAL ROLE app_user;
  FOREACH k IN ARRAY ARRAY['SELECT 1 FROM app.request_followups', 'SELECT app.follow_unanswered()', 'SELECT app.public_switch_driver(''x'', ''{}'')', 'SELECT * FROM app.public_request_state(''x'')'] LOOP
    BEGIN EXECUTE k; msg := 'lu'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Accès ouvert : ' || k;
  END LOOP;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
