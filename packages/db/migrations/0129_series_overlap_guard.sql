-- Empêcher le double enregistrement d'une série avec un nouvel UUID après un calcul concurrent.
-- La réponse idempotente et les contraintes existantes de 0121 restent inchangées.
BEGIN;
CREATE OR REPLACE FUNCTION app.public_booking_series(p_series uuid, p_user uuid, p_fingerprint text, p_reference text, p_rides jsonb) RETURNS TABLE (reference text, instant boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
DECLARE
  src app.bookings;
  ride jsonb;
  k int := 0;
  bid uuid;
  first_id uuid;
  n int;
  waiting int;
  total bigint;
BEGIN
  IF p_series IS NULL OR p_user IS NULL OR p_fingerprint IS NULL OR jsonb_typeof(p_rides) IS DISTINCT FROM 'array' OR jsonb_array_length(p_rides) NOT BETWEEN 1 AND 12 THEN
    RAISE EXCEPTION 'Série à revoir' USING ERRCODE = '22023'; END IF;
  -- Un seul envoi à la fois par compte : la limite et le double envoi sont lus sans course en parallèle.
  PERFORM pg_advisory_xact_lock(hashtextextended('relais:series:' || p_user::text, 0));
  IF EXISTS (SELECT 1 FROM app.booking_series s WHERE s.series_id = p_series) THEN
    IF EXISTS (SELECT 1 FROM app.booking_series s LEFT JOIN app.passenger_booking_accounts a ON a.booking_id = s.booking_id
               WHERE s.series_id = p_series AND (s.fingerprint <> p_fingerprint OR a.passenger_user_id IS DISTINCT FROM p_user)) THEN
      RAISE EXCEPTION 'Envoi déjà utilisé' USING ERRCODE = 'P4090'; END IF;
    RETURN QUERY SELECT b.reference, b.instant_at IS NOT NULL FROM app.booking_series s JOIN app.bookings b ON b.id = s.booking_id WHERE s.series_id = p_series ORDER BY s.position;
    RETURN;
  END IF;
  SELECT b.* INTO src FROM app.bookings b JOIN app.passenger_booking_accounts a ON a.booking_id = b.id
    WHERE b.reference = p_reference AND a.passenger_user_id = p_user AND b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board', 'completed');
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  SELECT count(DISTINCT s.series_id) INTO n FROM app.booking_series s JOIN app.passenger_booking_accounts a ON a.booking_id = s.booking_id
    WHERE a.passenger_user_id = p_user AND s.created_at > now() - interval '24 hours';
  IF n >= 3 THEN RAISE EXCEPTION 'Trop de demandes' USING ERRCODE = 'P0001'; END IF;

  -- Le verrou transactionnel par passager est déjà acquis. Une autre série du même compte
  -- a pu être enregistrée depuis le calcul des prix. Revalider avant toute création.
  -- Même seuil strict de deux heures que passenger_repeat_source / priceDates.
  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_rides) AS x(ride)
    JOIN app.passenger_booking_accounts a ON a.passenger_user_id = p_user
    JOIN app.bookings b ON b.id = a.booking_id AND b.owner_driver_id = src.owner_driver_id
    WHERE b.pickup_at > now() AND b.status IN ('draft','quoted','confirmed','accepted','en_route','arrived','on_board')
      AND abs(extract(epoch FROM (b.pickup_at - (x.ride->>'pickupAt')::timestamptz))) < 7200
  ) OR EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_rides) WITH ORDINALITY AS x(ride,pos)
    JOIN jsonb_array_elements(p_rides) WITH ORDINALITY AS y(ride,pos) ON x.pos < y.pos
    WHERE abs(extract(epoch FROM ((x.ride->>'pickupAt')::timestamptz - (y.ride->>'pickupAt')::timestamptz))) < 7200
  ) THEN
    RAISE EXCEPTION 'Série en chevauchement' USING ERRCODE = 'P4129';
  END IF;

  PERFORM set_config('app.series', '1', true);
  FOR ride IN SELECT value FROM jsonb_array_elements(p_rides) WITH ORDINALITY ORDER BY ordinality LOOP
    k := k + 1;
    SELECT q.booking_id INTO STRICT bid FROM app.public_booking_request(ride) q;
    IF (SELECT b.owner_driver_id FROM app.bookings b WHERE b.id = bid) <> src.owner_driver_id THEN RAISE EXCEPTION 'Autre chauffeur' USING ERRCODE = '22023'; END IF;
    INSERT INTO app.passenger_booking_accounts (booking_id, passenger_user_id) VALUES (bid, p_user) ON CONFLICT (booking_id) DO NOTHING;
    INSERT INTO app.booking_series (booking_id, series_id, position, fingerprint) VALUES (bid, p_series, k, p_fingerprint);
    first_id := COALESCE(first_id, bid);
  END LOOP;
  PERFORM set_config('app.series', '', true);

  SELECT count(*) FILTER (WHERE b.status = 'draft'), sum(pv.total_cents) INTO waiting, total
    FROM app.booking_series s JOIN app.bookings b ON b.id = s.booking_id JOIN app.price_versions pv ON pv.id = b.price_version_id WHERE s.series_id = p_series;
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  SELECT src.owner_driver_id, 'booking_request', CASE WHEN k = 1 THEN 'Un client répète son trajet' ELSE 'Un client répète son trajet, ' || k || ' courses' END,
         bp.full_name || ' · dès le ' || app.fmt_paris(b.pickup_at) || ' · ' || app.fmt_euros(total) || CASE WHEN waiting > 0 THEN ' · ' || waiting || ' à confirmer' ELSE ' · déjà confirmé' END,
         '/espace/courses/' || first_id
    FROM app.bookings b JOIN app.booking_passengers bp ON bp.booking_id = b.id WHERE b.id = first_id;
  INSERT INTO app.email_queue (booking_id, kind) VALUES (first_id, 'client_series'), (first_id, 'driver_series');
  RETURN QUERY SELECT b.reference, b.instant_at IS NOT NULL FROM app.booking_series s JOIN app.bookings b ON b.id = s.booking_id WHERE s.series_id = p_series ORDER BY s.position;
END $$;
REVOKE ALL ON FUNCTION app.public_booking_series(uuid, uuid, text, text, jsonb) FROM PUBLIC, app_user;
COMMIT;
