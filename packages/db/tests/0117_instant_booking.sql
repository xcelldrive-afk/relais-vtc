-- Test : réservation confirmée aussitôt et relais vers un collègue. Données fictives, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  a uuid := 'a1170000-0000-4000-8000-00000000000a'; z uuid := 'a1170000-0000-4000-8000-00000000000b';
  base jsonb; bk uuid; b2 uuid; b app.bookings; tok text; r record; s record; n int; k text; msg text; t timestamptz := date_trunc('hour', now()) + interval '2 days';
BEGIN
  DELETE FROM app.email_queue; DELETE FROM app.notifications;
  INSERT INTO app.profiles (id, display_name, email) VALUES (a, 'A fictif', 'a@example.test'), (z, 'Z fictif', 'z@example.test');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (a, 'fictif-117-a', 'Fictif A', 'verified'), (z, 'fictif-117-z', 'Fictif Z', 'verified');
  ASSERT (SELECT instant_lead_h FROM app.drivers WHERE id = a) = 3, 'Réglage de départ';
  base := jsonb_build_object('slug', 'fictif-117-a', 'clientName', 'Client Fictif', 'phone', '+33600000117', 'email', 'client@example.test',
    'pickupLabel', 'Gare de Nantes', 'pickupLon', -1.54, 'pickupLat', 47.21, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.60, 'dropoffLat', 47.15,
    'pickupAt', t, 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 16000, 'durationS', 1800, 'instantOk', true);

  -- Sans voiture déclarée : la demande attend le chauffeur, comme avant
  SELECT booking_id INTO bk FROM app.public_booking_request(base); ASSERT (SELECT status FROM app.bookings WHERE id = bk) = 'draft', 'Sans voiture';
  UPDATE app.bookings SET status = 'cancelled' WHERE id = bk; DELETE FROM app.email_queue; DELETE FROM app.notifications;
  INSERT INTO app.vehicles (driver_id, make, model, seats) VALUES (a, 'Marque', 'Modèle', 4), (z, 'Marque', 'Modèle', 4);

  -- Libre : confirmée aussitôt, un seul message à chacun, prix figé
  SELECT booking_id INTO bk FROM app.public_booking_request(base); SELECT * INTO b FROM app.bookings WHERE id = bk; tok := b.tracking_token;
  ASSERT b.status = 'confirmed' AND b.instant_at IS NOT NULL AND b.assigned_driver_id IS NULL, 'Confirmation immédiate';
  SELECT string_agg(kind, ',' ORDER BY kind) INTO k FROM app.claim_email_batch(); ASSERT k = 'client_confirmed,driver_confirmed', format('E-mails : %s', k);
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = a AND kind = 'booking_request' AND title = 'Nouvelle course confirmée'; ASSERT n = 1, 'Le chauffeur est prévenu';
  ASSERT (SELECT count(*) FROM app.booking_status_events WHERE booking_id = bk) = 2, 'Historique complet';

  -- Même heure, ou trop peu de temps pour revenir : le chauffeur répond lui-même, jamais deux courses à la fois
  SELECT booking_id INTO b2 FROM app.public_booking_request(base || '{"phone":"+33600000118"}'); ASSERT (SELECT status FROM app.bookings WHERE id = b2) = 'draft', 'Double réservation';
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-a'], t + interval '35 minutes', 1800, -1.60, 47.15, -1.54, 47.21, 1, 0)), 'Aucune marge';
  ASSERT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-a'], t + interval '55 minutes', 1800, -1.60, 47.15, -1.54, 47.21, 1, 0)), 'Départ sur place, marge suffisante';
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-a'], t + interval '55 minutes', 1800, -0.55, 47.46, -1.54, 47.21, 1, 0)), 'Départ à 85 km de la course précédente';
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-a'], t - interval '20 minutes', 1800, -1.54, 47.21, -1.60, 47.15, 1, 0)), 'Déborde sur la course suivante';
  -- Places, bagages, délai, réglage coupé, absence, rendez-vous personnel, chauffeur suspendu
  t := t + interval '1 day';
  ASSERT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-a'], t, 1800, -1.54, 47.21, -1.60, 47.15, 4, 3)), 'Voiture pleine acceptée';
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-a'], t, 1800, -1.54, 47.21, -1.60, 47.15, 5, 1)), 'Trop de passagers';
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-a'], t, 1800, -1.54, 47.21, -1.60, 47.15, 2, 4)), 'Trop de bagages';
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-z'], now() + interval '2 hours', 1800, -1.54, 47.21, -1.60, 47.15, 1, 0)), 'Moins de trois heures';
  SELECT booking_id INTO b2 FROM app.public_booking_request(base || jsonb_build_object('pickupAt', t, 'instantOk', false, 'phone', '+33600000119')); ASSERT (SELECT status FROM app.bookings WHERE id = b2) = 'draft', 'Départ loin de chez lui';
  INSERT INTO app.unavailabilities (driver_id, starts_at, ends_at) VALUES (a, t + interval '20 minutes', t + interval '3 hours');
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-a'], t, 1800, -1.54, 47.21, -1.60, 47.15, 1, 0)), 'Absence pendant la course';
  INSERT INTO app.calendar_imports (driver_id, source, sealed_url, block_online) VALUES (z, 'google', repeat('x', 60), false);
  INSERT INTO app.calendar_busy (driver_id, starts_at, ends_at) VALUES (z, t, t + interval '1 hour');
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-z'], t, 1800, -1.54, 47.21, -1.60, 47.15, 1, 0)), 'Rendez-vous personnel';
  DELETE FROM app.calendar_busy; DELETE FROM app.unavailabilities WHERE driver_id = a;
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  UPDATE app.drivers SET instant_lead_h = NULL WHERE id = a; GET DIAGNOSTICS n = ROW_COUNT; ASSERT n = 1, 'Le chauffeur règle';
  RESET ROLE;
  ASSERT NOT EXISTS (SELECT 1 FROM app.public_instant(ARRAY['fictif-117-a'], t, 1800, -1.54, 47.21, -1.60, 47.15, 1, 0)), 'Réglage coupé';
  UPDATE app.drivers SET instant_lead_h = 3 WHERE id = a;

  -- Je ne peux pas la faire : elle reste confirmée, part à tout le réseau, une seule offre
  PERFORM set_config('app.user_id', z::text, true); SET LOCAL ROLE app_user;
  BEGIN PERFORM app.relay_ride(bk); msg := 'fait'; EXCEPTION WHEN no_data_found OR SQLSTATE 'P0002' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Course d''un autre';
  PERFORM set_config('app.user_id', a::text, true);
  SELECT * INTO r FROM app.my_relay(bk); ASSERT r.instant AND r.can_relay AND NOT r.relayed, 'Bouton proposé';
  PERFORM app.relay_ride(bk); PERFORM app.relay_ride(bk);
  SELECT * INTO r FROM app.my_relay(bk); ASSERT r.relayed AND NOT r.can_relay, 'Relais ouvert';
  RESET ROLE;
  SELECT count(*) INTO n FROM app.shares WHERE booking_id = bk; ASSERT n = 1, 'Deux offres';
  SELECT * INTO r FROM app.shares WHERE booking_id = bk; ASSERT r.commission_bp = 1000 AND r.expires_at = b.pickup_at - interval '1 hour' AND r.to_driver_id IS NULL, 'Offre au réseau';
  ASSERT (SELECT status FROM app.bookings WHERE id = bk) = 'confirmed', 'La course reste confirmée';
  SELECT count(*) INTO n FROM app.notifications WHERE recipient_id = z AND kind = 'new_offer'; ASSERT n = 1, 'Le collègue est prévenu';
  SELECT * INTO s FROM app.public_request_state(tok); ASSERT s.waiting AND s.relay AND NOT s.switchable AND s.switchable_later AND s.answer_by > now() + interval '59 minutes', 'Le client voit la recherche';
  -- Une heure sans reprise : le chauffeur et le client sont prévenus une fois
  DELETE FROM app.email_queue;
  SELECT * INTO r FROM app.follow_unanswered(now() + interval '61 minutes'); ASSERT r.told >= 1 AND r.reminded >= 1, format('Relance du relais : %s', r);
  SELECT * INTO r FROM app.follow_unanswered(now() + interval '62 minutes'); ASSERT r.told = 0, 'Message en double';
  ASSERT (SELECT count(*) FROM app.email_queue WHERE booking_id = bk AND kind = 'client_relay') = 1, 'E-mail du client';
  -- Le client choisit un autre chauffeur, libre : confirmée aussitôt, l'offre s'arrête
  UPDATE app.ride_relays SET asked_at = now() - interval '2 hours' WHERE booking_id = bk;
  SELECT * INTO r FROM app.public_switch_driver(tok, jsonb_build_object('slug', 'fictif-117-z', 'totalCents', 5600, 'distanceM', 16000, 'durationS', 1800, 'instantOk', true));
  SELECT * INTO b FROM app.bookings WHERE tracking_token = r.tracking_token; ASSERT b.owner_driver_id = z AND b.status = 'confirmed', 'Nouveau chauffeur confirmé';
  ASSERT (SELECT status FROM app.bookings WHERE id = bk) = 'cancelled' AND (SELECT status FROM app.shares WHERE booking_id = bk) = 'cancelled', 'Première course close';

  -- Un collègue reprend : le client garde sa course et son prix
  SELECT booking_id INTO bk FROM app.public_booking_request(base || jsonb_build_object('pickupAt', t, 'phone', '+33600000120'));
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user; PERFORM app.set_booking_status(bk, 'accepted'); PERFORM app.relay_ride(bk);
  PERFORM set_config('app.user_id', z::text, true); PERFORM app.accept_share((SELECT share_id FROM app.my_offers() WHERE booking_id = bk));
  RESET ROLE;
  SELECT * INTO b FROM app.bookings WHERE id = bk; ASSERT b.status = 'accepted' AND b.assigned_driver_id = z AND b.owner_driver_id = a, 'Reprise par un collègue';
  SELECT * INTO s FROM app.public_request_state(b.tracking_token); ASSERT NOT s.waiting AND NOT s.relay AND NOT s.switchable, 'Plus de recherche';
  -- Trop tard pour passer la course en ligne
  UPDATE app.bookings SET assigned_driver_id = NULL, status = 'confirmed' WHERE id = bk; UPDATE app.shares SET status = 'cancelled' WHERE booking_id = bk; UPDATE app.bookings SET pickup_at = now() + interval '1 hour' WHERE id = bk;
  PERFORM set_config('app.user_id', a::text, true); SET LOCAL ROLE app_user;
  BEGIN PERFORM app.relay_ride(bk); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P0117' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Départ trop proche';
  -- Fonctions du serveur et table fermées
  FOREACH k IN ARRAY ARRAY['SELECT 1 FROM app.ride_relays', 'SELECT * FROM app.public_instant(ARRAY[''x''], now(), 1, 1, 1, 1, 1, 1, 1)', 'SELECT * FROM app.public_booking_request(''{}'')', 'SELECT app.follow_unanswered()',
    'UPDATE app.bookings SET instant_at = now()'] LOOP
    BEGIN EXECUTE k; msg := 'ouvert'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Accès ouvert : ' || k;
  END LOOP;
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
