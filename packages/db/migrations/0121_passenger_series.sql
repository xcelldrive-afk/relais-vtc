-- Trajets répétés par le passager : « tous les lundis à 8 h ». Il part d'une course déjà réservée depuis son compte, voit chaque date et chaque prix, puis réserve tout en une fois.
-- Chaque course garde son prix figé, sa référence, son suivi et ses propres règles d'annulation. Aucune donnée supprimée, aucune course existante modifiée.
BEGIN;

CREATE TABLE app.booking_series (
  booking_id  uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  series_id   uuid NOT NULL,
  position    smallint NOT NULL CHECK (position BETWEEN 1 AND 12),
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (series_id, position)
);
ALTER TABLE app.booking_series ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.booking_series FROM PUBLIC, app_user;
COMMENT ON TABLE app.booking_series IS 'Courses réservées ensemble par un passager (0121). Lecture et écriture par fonctions seulement.';

-- La course à répéter, pour son passager seulement, et les heures qu'il a déjà réservées chez ce chauffeur.
CREATE FUNCTION app.passenger_repeat_source(p_reference text) RETURNS TABLE (
  slug text, company text, pickup_label text, pickup_lon float8, pickup_lat float8, dropoff_label text, dropoff_lon float8, dropoff_lat float8,
  pickup_at timestamptz, passengers int, luggage int, options jsonb, client_name text, phone text, email text, booked timestamptz[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.slug, d.company_name, b.pickup_address, public.ST_X(b.pickup_point::public.geometry), public.ST_Y(b.pickup_point::public.geometry),
    b.dropoff_address, public.ST_X(b.dropoff_point::public.geometry), public.ST_Y(b.dropoff_point::public.geometry), b.pickup_at, b.passengers::int, b.luggage::int,
    COALESCE((SELECT jsonb_object_agg(o.kind, o.quantity) FROM app.booking_options o WHERE o.booking_id = b.id), '{}'::jsonb), bp.full_name, bp.phone, c.email,
    ARRAY(SELECT x.pickup_at FROM app.passenger_booking_accounts y JOIN app.bookings x ON x.id = y.booking_id
          WHERE y.passenger_user_id = pa.passenger_user_id AND x.owner_driver_id = b.owner_driver_id AND x.pickup_at > now() AND x.status IN ('draft', 'quoted', 'confirmed', 'accepted') ORDER BY 1 LIMIT 200)
  FROM app.passenger_booking_accounts pa JOIN app.bookings b ON b.id = pa.booking_id JOIN app.drivers d ON d.id = b.owner_driver_id AND d.status = 'verified'
  JOIN app.booking_passengers bp ON bp.booking_id = b.id AND bp.phone IS NOT NULL LEFT JOIN app.clients c ON c.id = b.client_id
  WHERE pa.passenger_user_id = app.current_user_id() AND b.reference = p_reference AND b.source = 'own'
    AND b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board', 'completed') AND b.pickup_point IS NOT NULL AND b.dropoff_point IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id = b.id)
$$;

-- Une réservation en ligne, comme avant. Seules différences : pas de limite de 5 ni d'avis par course quand elle fait partie d'une série.
CREATE OR REPLACE FUNCTION app.public_booking_request(p jsonb)
RETURNS TABLE (booking_id uuid, reference text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  d app.drivers;
  pickup timestamptz := (p->>'pickupAt')::timestamptz;
  v_phone text := p->>'phone';
  cid uuid;
  linked_account text := p->>'linkedAccountId';
  network_requested boolean := coalesce(p->>'networkRequested'='true',false);
  bid uuid := gen_random_uuid();
  pvid uuid := gen_random_uuid();
  k text;
  n int;
  ref text;
  pid uuid;
  pname text;
  v_channel text := CASE WHEN p->>'channel' = 'qr' THEN 'qr' ELSE 'page' END;
  instant boolean := false;
  -- Trajet répété (0121) : posé par public_booking_series dans la même transaction, avec sa propre limite et un seul avis.
  series boolean := COALESCE(current_setting('app.series', true), '') = '1';
BEGIN
  SELECT * INTO d FROM app.drivers WHERE slug = lower(p->>'slug') AND status = 'verified';
  IF NOT FOUND THEN RAISE EXCEPTION 'Chauffeur introuvable' USING ERRCODE = 'P0002'; END IF;
  IF pickup < now() + interval '1 hour' THEN RAISE EXCEPTION 'Délai trop court' USING ERRCODE = 'P0001'; END IF;
  IF v_phone IS NULL OR v_phone !~ '^\+[0-9]{8,15}$' THEN RAISE EXCEPTION 'Téléphone invalide' USING ERRCODE = 'P0001'; END IF;
  FOR k IN SELECT jsonb_object_keys(COALESCE(p->'options', '{}'::jsonb)) LOOP
    IF NOT EXISTS (SELECT 1 FROM app.driver_options WHERE driver_id = d.id AND kind::text = k AND available) THEN
      RAISE EXCEPTION 'Option non proposée' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;
  IF network_requested AND linked_account IS NULL THEN RAISE EXCEPTION 'Rattachement non valide' USING ERRCODE='P4091'; END IF;
  -- Un identifiant de compte ne provient que du serveur authentifié. La base revalide le rattachement sous verrou.
  IF linked_account IS NOT NULL THEN
    IF linked_account !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      RAISE EXCEPTION 'Rattachement non valide' USING ERRCODE='P4091';
    END IF;
    SELECT c.id INTO cid FROM app.client_account_links l JOIN app.clients c ON c.id=l.client_id
      WHERE l.passenger_user_id=linked_account::uuid AND c.owner_driver_id=d.id FOR SHARE OF l,c;
    IF NOT FOUND THEN RAISE EXCEPTION 'Rattachement non valide' USING ERRCODE='P4091'; END IF;
  ELSE
    -- Le téléphone non vérifié n'autorise pas une attribution à un compte rattaché.
    SELECT c.id INTO cid FROM app.clients c WHERE c.owner_driver_id=d.id AND c.phone=v_phone
      AND NOT EXISTS(SELECT 1 FROM app.client_account_links l WHERE l.client_id=c.id) ORDER BY c.created_at LIMIT 1;
  END IF;

  -- Anti-abus : le numéro du passager ou la fiche rattachée, sans modifier la fiche historique.
  SELECT count(*) INTO n FROM app.audit_logs a
   JOIN app.bookings b ON b.id=a.entity_id
   LEFT JOIN app.booking_passengers bp ON bp.booking_id=b.id
   WHERE a.action='booking.requested' AND a.at>now()-interval '24 hours'
     AND b.owner_driver_id=d.id AND (bp.phone=v_phone OR (cid IS NOT NULL AND b.client_id=cid))
     AND NOT EXISTS (SELECT 1 FROM app.booking_series s WHERE s.booking_id=b.id);
  IF n>=5 AND NOT series THEN RAISE EXCEPTION 'Trop de demandes' USING ERRCODE='P0001'; END IF;

  -- Partenaire : seulement un partenaire actif de ce chauffeur ; sinon la demande part sans partenaire.
  IF p->>'partnerCode' IS NOT NULL THEN
    SELECT pa.id, pa.name INTO pid, pname FROM app.partners pa
     WHERE pa.code = lower(p->>'partnerCode') AND pa.owner_driver_id = d.id AND pa.active;
  END IF;

  IF cid IS NULL THEN
    INSERT INTO app.clients (owner_driver_id, full_name, phone, email)
    VALUES (d.id, p->>'clientName', v_phone, NULLIF(p->>'email', '')) RETURNING id INTO cid;
  END IF;

  -- « instantOk » vient du serveur : départ près de chez le chauffeur et trajet vraiment calculé. L'agenda est relu ici, sous verrou.
  IF p->>'instantOk' = 'true' AND NOT network_requested THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('relais:driver:agenda:' || d.id::text, 0));
    instant := app.instant_slot(d.id, pickup, (p->>'durationS')::int, (p->>'pickupLon')::float8, (p->>'pickupLat')::float8, (p->>'dropoffLon')::float8, (p->>'dropoffLat')::float8,
                                (p->>'passengers')::int, (p->>'luggage')::int);
  END IF;
  PERFORM set_config('app.instant', CASE WHEN instant THEN '1' ELSE '' END, true);

  INSERT INTO app.bookings (id, owner_driver_id, client_id, source, status, pickup_address, pickup_point, dropoff_address, dropoff_point,
                            pickup_at, passengers, luggage, vehicle_category, client_message, partner_id, channel)
  VALUES (bid, d.id, cid, 'own', 'draft',
          p->>'pickupLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'pickupLon')::float8, (p->>'pickupLat')::float8), 4326)::public.geography,
          p->>'dropoffLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'dropoffLon')::float8, (p->>'dropoffLat')::float8), 4326)::public.geography,
          pickup, (p->>'passengers')::smallint, (p->>'luggage')::smallint, COALESCE((p->>'vehicleCategory')::app.vehicle_cat, 'berline'),
          NULLIF(p->>'message', ''), pid, v_channel);
  IF linked_account IS NOT NULL THEN
    INSERT INTO app.passenger_booking_accounts(booking_id,passenger_user_id) VALUES(bid,linked_account::uuid);
  END IF;
  IF network_requested THEN INSERT INTO app.booking_network_preferences(booking_id) VALUES(bid); END IF;
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bid, p->>'clientName', v_phone);
  INSERT INTO app.booking_options (booking_id, kind, quantity)
  SELECT bid, key::app.option_kind, value::int FROM jsonb_each_text(COALESCE(p->'options', '{}'::jsonb));
  -- Prix calculé par le serveur avec la grille du chauffeur : il en est l'auteur.
  INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown, created_by)
  VALUES (pvid, bid, (p->>'totalCents')::bigint, (p->>'distanceM')::int, (p->>'durationS')::int, COALESCE(p->'breakdown', '{}'::jsonb), d.id);
  UPDATE app.bookings SET price_version_id = pvid WHERE id = bid RETURNING bookings.reference INTO ref;
  IF instant THEN UPDATE app.bookings SET status = 'confirmed', instant_at = now() WHERE id = bid; END IF;
  PERFORM set_config('app.instant', '', true);

  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  SELECT d.id, 'booking_request', CASE WHEN instant THEN 'Nouvelle course confirmée' ELSE 'Nouvelle demande de réservation' END,
          (p->>'clientName') || ' · ' || app.fmt_paris(pickup) || ' · ' || app.fmt_euros((p->>'totalCents')::bigint)
            || COALESCE(' · via ' || pname, ''),
          '/espace/courses/' || bid WHERE NOT series;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (NULL, 'booking.requested', 'bookings', bid, jsonb_build_object('slug', d.slug, 'partner_id', pid, 'channel', v_channel, 'account_linked', linked_account IS NOT NULL, 'network_requested',network_requested, 'instant', instant, 'series', series));

  booking_id := bid;
  reference := ref;
  RETURN NEXT;
END $$;

CREATE OR REPLACE FUNCTION app.queue_booking_emails() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  kinds text[] := '{}';
  who text := COALESCE(current_setting('app.cancelled_by', true), '');
  instant boolean := COALESCE(current_setting('app.instant', true), '') = '1';
  ordered boolean := COALESCE(current_setting('app.order', true), '') = '1';
BEGIN
  -- Trajets répétés : un seul e-mail pour la série, mis en file par public_booking_series.
  IF COALESCE(current_setting('app.series', true), '') = '1' THEN RETURN NULL; END IF;
  IF NEW.channel IS NULL OR NEW.source NOT IN ('own', 'public') THEN RETURN NULL; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'draft' AND NOT instant AND NOT ordered THEN kinds := ARRAY['driver_request', 'client_received']; END IF;
  ELSE
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NEW.status = 'confirmed' AND OLD.status IN ('draft', 'quoted') THEN
        kinds := kinds || CASE WHEN ordered THEN 'client_driver_found' ELSE 'client_confirmed' END;
        IF instant THEN kinds := kinds || 'driver_confirmed'::text; END IF;
      ELSIF NEW.status = 'cancelled' AND who <> 'replaced' THEN
        kinds := kinds || CASE WHEN who = 'client' THEN 'driver_cancelled' ELSE 'client_cancelled' END;
      ELSIF NEW.status IN ('completed', 'no_show') THEN kinds := kinds || 'client_invoice'::text;
      END IF;
    ELSIF NEW.pickup_at IS DISTINCT FROM OLD.pickup_at AND NEW.status IN ('confirmed', 'accepted') THEN
      kinds := kinds || 'client_rescheduled'::text;
    END IF;
  END IF;
  -- Un message pas encore parti est remplacé par le plus récent du même type.
  DELETE FROM app.email_queue WHERE booking_id = NEW.id AND kind = ANY (kinds) AND sent_at IS NULL;
  INSERT INTO app.email_queue (booking_id, kind) SELECT NEW.id, unnest(kinds);
  RETURN NULL;
END $$;

ALTER TABLE app.email_queue DROP CONSTRAINT email_queue_kind_check;
ALTER TABLE app.email_queue ADD CONSTRAINT email_queue_kind_check
  CHECK (kind IN ('driver_request', 'driver_cancelled', 'client_received', 'client_confirmed', 'client_cancelled', 'client_rescheduled', 'client_alternatives', 'client_invoice', 'driver_issue', 'client_issue_answer', 'driver_confirmed', 'client_relay', 'client_driver_found', 'client_series', 'driver_series'));

-- Serveur seulement, avec l'identifiant vérifié du compte. Tout est créé, ou rien. Le même envoi redonne les mêmes courses.
CREATE FUNCTION app.public_booking_series(p_series uuid, p_user uuid, p_fingerprint text, p_reference text, p_rides jsonb) RETURNS TABLE (reference text, instant boolean)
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

-- Dates de la série, pour l'e-mail. Serveur seulement.
CREATE FUNCTION app.series_rides(p_booking uuid) RETURNS TABLE (pickup_at timestamptz, confirmed boolean, total_cents bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.pickup_at, b.status IN ('confirmed', 'accepted'), pv.total_cents
  FROM app.booking_series f JOIN app.booking_series s ON s.series_id = f.series_id JOIN app.bookings b ON b.id = s.booking_id JOIN app.price_versions pv ON pv.id = b.price_version_id
  WHERE f.booking_id = p_booking AND b.status NOT IN ('cancelled') ORDER BY b.pickup_at
$$;

REVOKE ALL ON FUNCTION app.passenger_repeat_source(text), app.public_booking_request(jsonb), app.queue_booking_emails(), app.public_booking_series(uuid, uuid, text, text, jsonb), app.series_rides(uuid) FROM PUBLIC, app_user;
GRANT EXECUTE ON FUNCTION app.passenger_repeat_source(text) TO app_user;

COMMIT;
