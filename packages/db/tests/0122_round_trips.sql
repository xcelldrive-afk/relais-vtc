-- Test : aller-retour, chez un chauffeur et confirmé par XCELL. Données fictives, tarif d'essai, tout est annulé. Résultat attendu : ERROR TESTS_OK.
DO $test$
DECLARE
  x uuid := 'a1220000-0000-4000-8000-000000000001'; d uuid := 'a1220000-0000-4000-8000-00000000000a'; me uuid := 'a1220000-0000-4000-8000-00000000000c';
  rid uuid := 'a1220000-0000-4000-8000-0000000000f1'; fp text := repeat('a', 64); o jsonb; k jsonb; r record; q record; n int; m int; msg text; t timestamptz := date_trunc('hour', now()) + interval '3 days';
BEGIN
  DELETE FROM app.email_queue; DELETE FROM app.notifications;
  INSERT INTO app.profiles (id, display_name, email, role) VALUES (x, 'XCELL fictif', 'x@example.test', 'admin');
  INSERT INTO app.profiles (id, display_name, email) VALUES (d, 'Chauffeur fictif', 'd@example.test');
  INSERT INTO app.drivers (id, slug, company_name, status) VALUES (d, 'fictif-122', 'Fictif 122', 'verified');
  INSERT INTO app.vehicles (driver_id, make, model, seats) VALUES (d, 'Marque', 'Modèle', 4);
  o := jsonb_build_object('slug', 'fictif-122', 'clientName', 'Client Fictif', 'phone', '+33600000122', 'email', 'client@example.test', 'message', 'Vol : AF1234',
    'pickupLabel', 'Gare de Nantes', 'pickupLon', -1.54, 'pickupLat', 47.21, 'dropoffLabel', 'Aéroport', 'dropoffLon', -1.60, 'dropoffLat', 47.15,
    'pickupAt', t, 'passengers', 2, 'luggage', 1, 'totalCents', 5000, 'distanceM', 16000, 'durationS', 1800, 'instantOk', true);
  k := o || jsonb_build_object('message', 'Vol : AF5678', 'pickupLabel', 'Aéroport', 'pickupLon', -1.60, 'pickupLat', 47.15, 'dropoffLabel', 'Gare de Nantes', 'dropoffLon', -1.54, 'dropoffLat', 47.21, 'pickupAt', t + interval '2 days', 'totalCents', 6000);

  -- Rien n'est ouvert aux chauffeurs ni aux clients : tout passe par le serveur
  PERFORM set_config('app.user_id', d::text, true); SET LOCAL ROLE app_user;
  BEGIN PERFORM 1 FROM app.round_trips; msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Table lisible';
  BEGIN PERFORM app.public_round_trip_once(rid, fp, o, k); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Réservation hors serveur';
  BEGIN PERFORM app.place_round_trip(o, k); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Commande hors serveur';
  BEGIN PERFORM app.public_other_leg('x'); msg := 'fait'; EXCEPTION WHEN insufficient_privilege THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Autre trajet hors serveur';
  RESET ROLE;

  -- Deux courses entières, un prix figé chacune, chacune son vol, confirmées
  SELECT * INTO r FROM app.public_round_trip_once(rid, fp, o, k, me);
  SELECT count(*) INTO n FROM app.bookings b WHERE b.tracking_token IN (r.tracking_token, r.return_token) AND b.status = 'confirmed'; ASSERT n = 2, format('Confirmées : %s', n);
  SELECT pv.total_cents INTO n FROM app.bookings b JOIN app.price_versions pv ON pv.id = b.price_version_id WHERE b.tracking_token = r.tracking_token;
  SELECT pv.total_cents INTO m FROM app.bookings b JOIN app.price_versions pv ON pv.id = b.price_version_id WHERE b.tracking_token = r.return_token; ASSERT n = 5000 AND m = 6000, 'Prix de chaque trajet';
  ASSERT (SELECT count(*) FROM app.passenger_booking_accounts a WHERE a.passenger_user_id = me) = 2, 'Les deux dans Mes trajets';
  SELECT * INTO q FROM app.public_other_leg(r.tracking_token); ASSERT q.token = r.return_token AND q.is_return AND q.pickup_at = t + interval '2 days' AND q.status = 'confirmed', 'Retour vu de l''aller';
  SELECT * INTO q FROM app.public_other_leg(r.return_token); ASSERT q.token = r.tracking_token AND NOT q.is_return AND q.pickup_at = t, 'Aller vu du retour';
  SELECT count(*) INTO n FROM app.public_other_leg('inconnu'); ASSERT n = 0, 'Jeton inconnu';

  -- Double envoi : les mêmes courses. Autre contenu : refus.
  SELECT * INTO q FROM app.public_round_trip_once(rid, fp, o, k, me); ASSERT q.tracking_token = r.tracking_token AND q.return_token = r.return_token, 'Double envoi';
  ASSERT (SELECT count(*) FROM app.bookings b WHERE b.owner_driver_id = d) = 2 AND (SELECT count(*) FROM app.round_trips) = 1, 'Une seule paire';
  BEGIN PERFORM app.public_round_trip_once(rid, repeat('b', 64), o, k, me); msg := 'fait'; EXCEPTION WHEN SQLSTATE 'P4090' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Même formulaire, autre trajet';

  -- Tout ou rien : un retour refusé annule l'aller
  BEGIN PERFORM app.public_round_trip_once(gen_random_uuid(), repeat('c', 64), o || jsonb_build_object('pickupAt', t + interval '5 days'), k || jsonb_build_object('pickupAt', t + interval '4 days')); msg := 'fait'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Retour avant l''aller';
  BEGIN PERFORM app.public_round_trip_once(gen_random_uuid(), repeat('c', 64), o || jsonb_build_object('pickupAt', t + interval '5 days'), k || jsonb_build_object('pickupAt', t + interval '6 days', 'passengers', 0)); msg := 'fait'; EXCEPTION WHEN OTHERS THEN msg := 'refus'; END;
  ASSERT msg = 'refus' AND (SELECT count(*) FROM app.bookings b WHERE b.owner_driver_id = d) = 2, 'Aller gardé sans son retour';
  BEGIN PERFORM app.public_round_trip_once(gen_random_uuid(), repeat('c', 64), o, k || '{"slug":"autre"}'); msg := 'fait'; EXCEPTION WHEN SQLSTATE '22023' THEN msg := 'refus'; END; ASSERT msg = 'refus', 'Deux chauffeurs';

  -- Un retour collé à l'aller n'est pas confirmé sans le chauffeur ; 15 minutes après, il l'est
  SELECT * INTO r FROM app.public_round_trip_once(gen_random_uuid(), repeat('d', 64), o || jsonb_build_object('pickupAt', t + interval '7 days', 'phone', '+33600000123'), k || jsonb_build_object('pickupAt', t + interval '7 days 40 minutes', 'phone', '+33600000123'));
  SELECT * INTO q FROM app.public_other_leg(r.tracking_token); ASSERT q.status = 'draft', format('Retour serré : %s', q.status);
  SELECT * INTO r FROM app.public_round_trip_once(gen_random_uuid(), repeat('e', 64), o || jsonb_build_object('pickupAt', t + interval '8 days', 'phone', '+33600000123'), k || jsonb_build_object('pickupAt', t + interval '8 days 45 minutes', 'phone', '+33600000123'));
  SELECT * INTO q FROM app.public_other_leg(r.tracking_token); ASSERT q.status = 'confirmed', format('Retour après 15 min : %s', q.status);

  -- Course confirmée par XCELL : mêmes règles
  PERFORM set_config('app.user_id', x::text, true); SET LOCAL ROLE app_user;
  PERFORM app.admin_save_zone('{"zone":"france","base_cents":500,"per_km_cents":200,"per_min_cents":0,"minimum_cents":2000,"night_pct":0,"night_from":20,"night_to":7,"sunday_pct":0,"van_pct":0}');
  PERFORM app.admin_order_settings(true, 2, 24, 60); RESET ROLE;
  o := (o - 'slug') || jsonb_build_object('requestId', gen_random_uuid(), 'fingerprint', 'f1', 'zone', 'france', 'phone', '+33600000124', 'pickupAt', t + interval '10 days', 'near', '[]'::jsonb);
  k := (k - 'slug') || jsonb_build_object('requestId', o->>'requestId', 'fingerprint', 'f1', 'zone', 'france', 'phone', '+33600000124', 'pickupAt', t + interval '11 days', 'near', '[]'::jsonb);
  SELECT * INTO r FROM app.place_round_trip(o, k); SELECT * INTO q FROM app.place_round_trip(o, k);
  ASSERT r.tracking_token = q.tracking_token AND r.return_token = q.return_token AND (SELECT count(*) FROM app.orders) = 2, 'Deux commandes, une fois';
  SELECT * INTO q FROM app.public_other_leg(r.tracking_token); ASSERT q.is_return AND q.pickup_at = t + interval '11 days' AND q.status = 'searching', 'Retour XCELL';
  BEGIN PERFORM app.place_round_trip(o || jsonb_build_object('requestId', gen_random_uuid()), k || '{"passengers":0}'); msg := 'fait'; EXCEPTION WHEN OTHERS THEN msg := 'refus'; END;
  ASSERT msg = 'refus' AND (SELECT count(*) FROM app.orders) = 2, 'Commande gardée sans son retour';

  -- Conservation : un an
  ASSERT app.erase_old_round_trips() = 0, 'Effacé trop tôt';
  SELECT count(*) INTO n FROM app.round_trips; m := app.erase_old_round_trips(now() + interval '13 months'); ASSERT m = n, format('Effacées : %s sur %s', m, n);
  ASSERT NOT EXISTS (SELECT 1 FROM app.round_trips), 'Paires restantes';
  RAISE EXCEPTION 'TESTS_OK';
END $test$;
