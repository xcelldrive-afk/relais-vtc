-- Réservation confirmée aussitôt. Décision de Mehdi (28/12/2026) : le client n'attend plus la réponse du chauffeur.
-- La course est confirmée quand le chauffeur est libre, avec une voiture assez grande et assez de temps pour venir. Sinon, la demande suit la règle 0093.
-- Un chauffeur indépendant peut toujours dire non : il coupe le réglage, ou passe la course à ses collègues sans que le client la perde.
-- Aucune donnée supprimée, aucune course existante modifiée.
BEGIN;

ALTER TABLE app.drivers ADD COLUMN instant_lead_h smallint DEFAULT 3 CHECK (instant_lead_h IN (1, 2, 3, 6, 12, 24, 48));
COMMENT ON COLUMN app.drivers.instant_lead_h IS 'Confirmation automatique des réservations en ligne, si le départ est au moins dans ce nombre d''heures. NULL : le chauffeur répond lui-même.';
GRANT UPDATE (instant_lead_h) ON app.drivers TO app_user;
ALTER TABLE app.bookings ADD COLUMN instant_at timestamptz;
COMMENT ON COLUMN app.bookings.instant_at IS 'Confirmée automatiquement à la réservation (0117).';

-- 1. Le chauffeur est-il libre ? Temps mort entre deux courses : 15 min, plus la route à vol d'oiseau majorée de 30 % à 60 km/h.
CREATE FUNCTION app.ride_gap(a public.geography, b public.geography) RETURNS interval
LANGUAGE sql IMMUTABLE SET search_path = app, pg_temp AS $$
  SELECT interval '15 minutes' + interval '1 second' * COALESCE(public.ST_Distance(a, b) * 1.3 / 16.7, 2700)
$$;
CREATE FUNCTION app.driver_free(p_driver uuid, p_at timestamptz, p_duration_s int, p_from public.geography, p_to public.geography) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH ride AS (SELECT p_at AS a, p_at + COALESCE(NULLIF(p_duration_s, 0), 2700) * interval '1 second' AS z)
  SELECT NOT EXISTS (SELECT 1 FROM app.unavailabilities u, ride WHERE u.driver_id = p_driver AND u.starts_at < ride.z + interval '15 minutes' AND u.ends_at > ride.a - interval '15 minutes')
    -- Un rendez-vous personnel bloque toujours, même si le chauffeur accepte de recevoir des demandes à ces heures.
    AND NOT EXISTS (SELECT 1 FROM app.calendar_busy c, ride WHERE c.driver_id = p_driver AND c.starts_at < ride.z + interval '15 minutes' AND c.ends_at > ride.a - interval '15 minutes')
    AND NOT EXISTS (
      SELECT 1 FROM app.bookings b LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id, ride
      WHERE COALESCE(b.assigned_driver_id, b.owner_driver_id) = p_driver AND b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board')
        AND b.pickup_at < ride.z + app.ride_gap(p_to, b.pickup_point)
        AND b.pickup_at + COALESCE(NULLIF(pv.duration_s, 0), 2700) * interval '1 second' + app.ride_gap(b.dropoff_point, p_from) > ride.a)
$$;
-- Sans voiture déclarée, rien ne prouve les places : pas de confirmation automatique. Coffre non renseigné : 3 bagages.
CREATE FUNCTION app.instant_slot(p_driver uuid, p_at timestamptz, p_duration_s int, from_lon float8, from_lat float8, to_lon float8, to_lat float8, p_passengers int, p_luggage int) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM app.drivers d WHERE d.id = p_driver AND d.status = 'verified' AND p_at >= now() + d.instant_lead_h * interval '1 hour')
    AND EXISTS (SELECT 1 FROM app.vehicles v WHERE v.driver_id = p_driver AND v.is_active AND v.seats >= p_passengers AND COALESCE(v.luggage_capacity, 3) >= p_luggage)
    AND app.driver_free(p_driver, p_at, p_duration_s, public.ST_SetSRID(public.ST_MakePoint(from_lon, from_lat), 4326)::public.geography, public.ST_SetSRID(public.ST_MakePoint(to_lon, to_lat), 4326)::public.geography)
$$;
-- Pour l'affichage avant l'envoi. Seulement oui ou non : ni agenda, ni motif.
CREATE FUNCTION app.public_instant(p_slugs text[], p_at timestamptz, p_duration_s int, from_lon float8, from_lat float8, to_lon float8, to_lat float8, p_passengers int, p_luggage int) RETURNS TABLE (slug text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.slug FROM app.drivers d WHERE d.slug = ANY (p_slugs) AND app.instant_slot(d.id, p_at, p_duration_s, from_lon, from_lat, to_lon, to_lat, p_passengers, p_luggage)
$$;

-- 2. Le chauffeur ne peut plus la faire : la course reste confirmée et part aussitôt chez les collègues.
CREATE TABLE app.ride_relays (
  booking_id uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  asked_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app.ride_relays ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.ride_relays FROM PUBLIC, app_user;

CREATE FUNCTION app.relay_open(b app.bookings, p_now timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.status = 'confirmed' AND b.source = 'own' AND b.channel IS NOT NULL AND b.pickup_at > p_now
    AND EXISTS (SELECT 1 FROM app.ride_relays r WHERE r.booking_id = b.id)
    AND EXISTS (SELECT 1 FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'offered')
$$;
CREATE FUNCTION app.relay_ride(p_booking uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); b app.bookings; rate int;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = p_booking FOR UPDATE;
  IF NOT FOUND OR me IS NULL OR b.owner_driver_id <> me THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF NOT app.is_verified_driver(me) THEN RAISE EXCEPTION 'Réservé aux chauffeurs vérifiés' USING ERRCODE = '42501'; END IF;
  -- Deux appuis : une seule offre.
  IF app.relay_open(b, now()) THEN RETURN; END IF;
  IF b.status NOT IN ('confirmed', 'accepted') OR COALESCE(b.assigned_driver_id, me) <> me OR b.source <> 'own' OR b.channel IS NULL
     OR EXISTS (SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id = b.id)
     OR EXISTS (SELECT 1 FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted') THEN
    RAISE EXCEPTION 'Course impossible à passer' USING ERRCODE = 'P0001';
  END IF;
  IF b.pickup_at <= now() + interval '70 minutes' THEN RAISE EXCEPTION 'Départ trop proche' USING ERRCODE = 'P0117'; END IF;
  IF b.status = 'accepted' OR b.assigned_driver_id IS NOT NULL THEN UPDATE app.bookings SET assigned_driver_id = NULL, status = 'confirmed' WHERE id = b.id; END IF;
  UPDATE app.shares SET status = 'cancelled' WHERE booking_id = b.id AND status = 'offered';
  INSERT INTO app.ride_relays (booking_id) VALUES (b.id) ON CONFLICT (booking_id) DO UPDATE SET asked_at = now();
  DELETE FROM app.request_followups f WHERE f.booking_id = b.id AND f.replaced_by IS NULL;
  SELECT least(greatest(COALESCE(d.default_share_commission_bp, 1000), 500), 2000) INTO rate FROM app.drivers d WHERE d.id = me;
  INSERT INTO app.shares (booking_id, from_driver_id, commission_bp, expires_at) VALUES (b.id, me, rate, b.pickup_at - interval '1 hour');
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data) VALUES (me, 'booking.relayed', 'bookings', b.id, jsonb_build_object('commission_bp', rate));
END $$;

-- 3. Le client peut choisir un autre chauffeur si personne ne reprend la course, avec les mêmes délais que pour une demande sans réponse.
CREATE FUNCTION app.request_deadline(b app.bookings) RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.request_answer_by(COALESCE(CASE WHEN b.status = 'confirmed' THEN (SELECT r.asked_at FROM app.ride_relays r WHERE r.booking_id = b.id) END, b.created_at), b.pickup_at)
$$;
CREATE OR REPLACE FUNCTION app.request_switchable(b app.bookings, p_now timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT (app.request_waiting(b, p_now) OR (app.relay_open(b, p_now) AND NOT EXISTS (SELECT 1 FROM app.pilot_checkout_attempts a WHERE a.booking_id = b.id)))
    AND p_now >= app.request_deadline(b) AND b.pickup_at > p_now + interval '1 hour'
    AND b.partner_id IS NULL AND b.pickup_point IS NOT NULL AND b.dropoff_point IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM app.client_account_links l WHERE l.client_id = b.client_id)
    AND EXISTS (SELECT 1 FROM app.booking_passengers bp WHERE bp.booking_id = b.id AND bp.phone IS NOT NULL)
$$;
DROP FUNCTION app.public_request_state(text, timestamptz);
CREATE FUNCTION app.public_request_state(p_token text, p_now timestamptz DEFAULT now())
RETURNS TABLE (waiting boolean, answer_by timestamptz, switchable boolean, switchable_later boolean, replaced_token text, owner_slug text,
               pickup_label text, pickup_lon float8, pickup_lat float8, dropoff_label text, dropoff_lon float8, dropoff_lat float8,
               pickup_at timestamptz, passengers int, luggage int, options jsonb, relay boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.request_waiting(b, p_now) OR app.relay_open(b, p_now), app.request_deadline(b), app.request_switchable(b, p_now),
         app.request_switchable(b, greatest(p_now, app.request_deadline(b))), nb.tracking_token, d.slug,
         b.pickup_address, public.ST_X(b.pickup_point::public.geometry), public.ST_Y(b.pickup_point::public.geometry),
         b.dropoff_address, public.ST_X(b.dropoff_point::public.geometry), public.ST_Y(b.dropoff_point::public.geometry),
         b.pickup_at, b.passengers::int, b.luggage::int,
         COALESCE((SELECT jsonb_object_agg(o.kind, o.quantity) FROM app.booking_options o WHERE o.booking_id = b.id), '{}'::jsonb), app.relay_open(b, p_now)
  FROM app.bookings b JOIN app.drivers d ON d.id = b.owner_driver_id
  LEFT JOIN app.request_followups f ON f.booking_id = b.id LEFT JOIN app.bookings nb ON nb.id = f.replaced_by
  WHERE b.tracking_token = p_token
$$;
-- Pour la fiche de course du chauffeur.
CREATE FUNCTION app.my_relay(p_booking uuid) RETURNS TABLE (instant boolean, relayed boolean, can_relay boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.instant_at IS NOT NULL, app.relay_open(b, now()),
    b.status IN ('confirmed', 'accepted') AND COALESCE(b.assigned_driver_id, b.owner_driver_id) = b.owner_driver_id AND b.source = 'own' AND b.channel IS NOT NULL
      AND b.pickup_at > now() + interval '70 minutes' AND NOT app.relay_open(b, now())
      AND NOT EXISTS (SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id = b.id)
      AND NOT EXISTS (SELECT 1 FROM app.shares s WHERE s.booking_id = b.id AND s.status = 'accepted')
  FROM app.bookings b WHERE b.id = p_booking AND b.owner_driver_id = app.current_user_id()
$$;

-- 4. Réservation : mêmes contrôles qu'avant, puis confirmation sous verrou si le chauffeur est libre.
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
     AND b.owner_driver_id=d.id AND (bp.phone=v_phone OR (cid IS NOT NULL AND b.client_id=cid));
  IF n>=5 THEN RAISE EXCEPTION 'Trop de demandes' USING ERRCODE='P0001'; END IF;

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
  VALUES (d.id, 'booking_request', CASE WHEN instant THEN 'Nouvelle course confirmée' ELSE 'Nouvelle demande de réservation' END,
          (p->>'clientName') || ' · ' || app.fmt_paris(pickup) || ' · ' || app.fmt_euros((p->>'totalCents')::bigint)
            || COALESCE(' · via ' || pname, ''),
          '/espace/courses/' || bid);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (NULL, 'booking.requested', 'bookings', bid, jsonb_build_object('slug', d.slug, 'partner_id', pid, 'channel', v_channel, 'account_linked', linked_account IS NOT NULL, 'network_requested',network_requested, 'instant', instant));

  booking_id := bid;
  reference := ref;
  RETURN NEXT;
END $$;

CREATE OR REPLACE FUNCTION app.public_switch_driver(p_token text, p_offer jsonb) RETURNS TABLE (reference text, tracking_token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
DECLARE
  b app.bookings;
  bp app.booking_passengers;
  done uuid;
  nid uuid;
  account uuid;
  mail text;
  relayed boolean;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE tracking_token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  -- Deux envois du même choix : le même résultat.
  SELECT f.replaced_by INTO done FROM app.request_followups f WHERE f.booking_id = b.id;
  IF done IS NOT NULL THEN
    RETURN QUERY SELECT n.reference, n.tracking_token FROM app.bookings n WHERE n.id = done;
    RETURN;
  END IF;
  IF NOT app.request_switchable(b, now()) THEN RAISE EXCEPTION 'Changement impossible' USING ERRCODE = 'P0093'; END IF;
  IF lower(p_offer->>'slug') = (SELECT slug FROM app.drivers WHERE id = b.owner_driver_id) THEN
    RAISE EXCEPTION 'Même chauffeur' USING ERRCODE = 'P0093';
  END IF;
  IF app.public_driver_unavailable(p_offer->>'slug', b.pickup_at) THEN RAISE EXCEPTION 'Chauffeur absent' USING ERRCODE = 'P0093'; END IF;
  SELECT * INTO bp FROM app.booking_passengers WHERE booking_id = b.id;
  SELECT email INTO mail FROM app.clients WHERE id = b.client_id;
  SELECT passenger_user_id INTO account FROM app.passenger_booking_accounts WHERE booking_id = b.id;

  relayed := app.relay_open(b, now());
  -- Course confirmée que le chauffeur ne peut plus faire : l'offre aux collègues s'arrête, le client a trouvé.
  IF relayed THEN UPDATE app.shares SET status = 'cancelled' WHERE booking_id = b.id AND status = 'offered'; END IF;

  SELECT q.booking_id INTO STRICT nid FROM app.public_booking_request(jsonb_build_object(
    'slug', p_offer->>'slug', 'totalCents', p_offer->'totalCents', 'distanceM', p_offer->'distanceM', 'durationS', p_offer->'durationS',
    'breakdown', p_offer->'breakdown', 'instantOk', p_offer->'instantOk', 'vehicleCategory', p_offer->>'vehicleCategory',
    'clientName', bp.full_name, 'phone', bp.phone, 'email', COALESCE(mail, ''), 'message', COALESCE(b.client_message, ''),
    'pickupLabel', b.pickup_address, 'pickupLon', public.ST_X(b.pickup_point::public.geometry), 'pickupLat', public.ST_Y(b.pickup_point::public.geometry),
    'dropoffLabel', b.dropoff_address, 'dropoffLon', public.ST_X(b.dropoff_point::public.geometry), 'dropoffLat', public.ST_Y(b.dropoff_point::public.geometry),
    'pickupAt', b.pickup_at, 'passengers', b.passengers, 'luggage', b.luggage, 'channel', 'page',
    'options', COALESCE((SELECT jsonb_object_agg(o.kind, o.quantity) FROM app.booking_options o WHERE o.booking_id = b.id), '{}'::jsonb))) q;
  -- L'historique du compte passager suit la nouvelle demande.
  IF account IS NOT NULL THEN INSERT INTO app.passenger_booking_accounts (booking_id, passenger_user_id) VALUES (nid, account); END IF;

  -- « replaced » : ni « annulée par le client », ni « le chauffeur refuse ». Le client reçoit seulement l'e-mail de sa nouvelle demande.
  PERFORM set_config('app.cancelled_by', 'replaced', true);
  UPDATE app.bookings SET status = 'cancelled' WHERE id = b.id;
  PERFORM set_config('app.cancelled_by', '', true);
  INSERT INTO app.request_followups (booking_id, replaced_by) VALUES (b.id, nid)
  ON CONFLICT (booking_id) DO UPDATE SET replaced_by = nid;
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (b.owner_driver_id, 'ride_status', 'Le client a choisi un autre chauffeur', CASE WHEN relayed THEN 'Tu ne pouvais plus la faire · ' ELSE 'Demande restée sans réponse · ' END || app.fmt_paris(b.pickup_at), '/espace/courses/' || b.id);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data) VALUES (NULL, 'booking.driver_switched', 'bookings', b.id, jsonb_build_object('new_booking', nid));
  RETURN QUERY SELECT n.reference, n.tracking_token FROM app.bookings n WHERE n.id = nid;
END $$;

CREATE OR REPLACE FUNCTION app.follow_unanswered(p_now timestamptz DEFAULT now()) RETURNS TABLE (reminded int, told int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  b app.bookings;
  answer timestamptz;
  n1 int := 0;
  n2 int := 0;
BEGIN
  FOR b IN SELECT * FROM app.bookings x WHERE x.status = 'draft' AND x.channel IS NOT NULL AND x.pickup_at > p_now
           AND x.created_at <= p_now - interval '7 minutes' ORDER BY x.created_at LIMIT 200 FOR UPDATE SKIP LOCKED LOOP
    CONTINUE WHEN NOT app.request_waiting(b, p_now);
    answer := app.request_answer_by(b.created_at, b.pickup_at);
    INSERT INTO app.request_followups (booking_id) VALUES (b.id) ON CONFLICT DO NOTHING;
    IF p_now >= b.created_at + (answer - b.created_at) / 2 THEN
      UPDATE app.request_followups SET reminded_at = p_now WHERE booking_id = b.id AND reminded_at IS NULL;
      IF FOUND THEN
        INSERT INTO app.notifications (recipient_id, kind, title, body, link)
        VALUES (b.owner_driver_id, 'booking_request', 'Un client attend ta réponse',
                'Course du ' || app.fmt_paris(b.pickup_at) || CASE WHEN p_now < answer
                  THEN ' · réponds avant ' || to_char(answer AT TIME ZONE 'Europe/Paris', 'HH24:MI') ELSE ' · réponds vite' END,
                '/espace/courses/' || b.id);
        n1 := n1 + 1;
      END IF;
    END IF;
    IF app.request_switchable(b, p_now) THEN
      UPDATE app.request_followups SET told_at = p_now WHERE booking_id = b.id AND told_at IS NULL;
      IF FOUND THEN INSERT INTO app.email_queue (booking_id, kind) VALUES (b.id, 'client_alternatives'); n2 := n2 + 1; END IF;
    END IF;
  END LOOP;
  -- Course confirmée proposée aux collègues et toujours pas reprise à l'heure dite : le chauffeur, puis son client.
  FOR b IN SELECT x.* FROM app.ride_relays r JOIN app.bookings x ON x.id = r.booking_id WHERE x.status = 'confirmed' AND x.pickup_at > p_now
           ORDER BY r.asked_at LIMIT 200 FOR UPDATE OF x SKIP LOCKED LOOP
    CONTINUE WHEN NOT app.relay_open(b, p_now) OR p_now < app.request_deadline(b);
    INSERT INTO app.request_followups (booking_id) VALUES (b.id) ON CONFLICT DO NOTHING;
    UPDATE app.request_followups SET reminded_at = p_now WHERE booking_id = b.id AND reminded_at IS NULL;
    IF FOUND THEN
      INSERT INTO app.notifications (recipient_id, kind, title, body, link)
      VALUES (b.owner_driver_id, 'booking_request', 'Aucun collègue n''a pris ta course', app.fmt_paris(b.pickup_at) || ' · Appelle ton client ou fais la course : elle reste à ton nom.', '/espace/courses/' || b.id);
      n1 := n1 + 1;
    END IF;
    IF app.request_switchable(b, p_now) THEN
      UPDATE app.request_followups SET told_at = p_now WHERE booking_id = b.id AND told_at IS NULL;
      IF FOUND THEN INSERT INTO app.email_queue (booking_id, kind) VALUES (b.id, 'client_relay'); n2 := n2 + 1; END IF;
    END IF;
  END LOOP;
  RETURN QUERY SELECT n1, n2;
END $$;

-- 5. E-mails : une course confirmée aussitôt n'envoie qu'un message à chacun.
ALTER TABLE app.email_queue DROP CONSTRAINT email_queue_kind_check;
ALTER TABLE app.email_queue ADD CONSTRAINT email_queue_kind_check
  CHECK (kind IN ('driver_request', 'driver_cancelled', 'client_received', 'client_confirmed', 'client_cancelled', 'client_rescheduled', 'client_alternatives', 'client_invoice', 'driver_issue', 'client_issue_answer', 'driver_confirmed', 'client_relay'));

CREATE OR REPLACE FUNCTION app.queue_booking_emails() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  kinds text[] := '{}';
  who text := COALESCE(current_setting('app.cancelled_by', true), '');
  instant boolean := COALESCE(current_setting('app.instant', true), '') = '1';
BEGIN
  IF NEW.channel IS NULL OR NEW.source NOT IN ('own', 'public') THEN RETURN NULL; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'draft' AND NOT instant THEN kinds := ARRAY['driver_request', 'client_received']; END IF;
  ELSE
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NEW.status = 'confirmed' AND OLD.status IN ('draft', 'quoted') THEN
        kinds := kinds || 'client_confirmed'::text;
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

CREATE OR REPLACE FUNCTION app.claim_email_batch(p_limit int DEFAULT 50)
RETURNS TABLE (id bigint, kind text, to_email text, to_name text, company text, reference text, booking_id uuid, tracking_token text,
               pickup_at timestamptz, pickup_address text, dropoff_address text, total_cents bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
BEGIN
  DELETE FROM app.email_queue q WHERE q.created_at < now() - interval '30 days';
  DELETE FROM app.email_queue q USING app.bookings b
  WHERE b.id = q.booking_id AND q.sent_at IS NULL AND (
    (q.kind NOT IN ('client_invoice', 'driver_issue', 'client_issue_answer') AND b.pickup_at < now()) OR (q.kind = 'client_invoice' AND app.client_invoice_id(b) IS NULL) OR q.created_at < now() - interval '24 hours'
    OR (q.kind = 'driver_issue' AND NOT EXISTS (SELECT 1 FROM app.ride_issues i WHERE i.booking_id = b.id AND i.status = 'open'))
    OR (q.kind IN ('driver_request', 'client_received') AND b.status NOT IN ('draft', 'quoted'))
    OR (q.kind IN ('client_confirmed', 'client_rescheduled', 'driver_confirmed', 'client_relay') AND b.status NOT IN ('confirmed', 'accepted'))
    OR (q.kind LIKE 'driver%' AND NOT EXISTS (SELECT 1 FROM app.drivers d JOIN app.profiles p ON p.id = d.id WHERE d.id = b.owner_driver_id AND d.email_alerts AND p.email LIKE '%_@_%'))
    OR (q.kind LIKE 'client%' AND NOT EXISTS (SELECT 1 FROM app.clients c WHERE c.id = b.client_id AND c.email LIKE '%_@_%')));
  RETURN QUERY
  WITH picked AS (
    SELECT q.id FROM app.email_queue q
    WHERE q.sent_at IS NULL AND q.attempts < 3 AND (q.claimed_at IS NULL OR q.claimed_at < now() - interval '5 minutes')
    ORDER BY q.id LIMIT least(greatest(p_limit, 1), 100) FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE app.email_queue q SET claimed_at = now(), attempts = q.attempts + 1 FROM picked WHERE q.id = picked.id RETURNING q.id, q.kind, q.booking_id
  )
  SELECT q.id, q.kind, CASE WHEN q.kind LIKE 'driver%' THEN p.email ELSE c.email END, CASE WHEN q.kind LIKE 'driver%' THEN p.display_name ELSE c.full_name END,
         d.company_name, b.reference, b.id, b.tracking_token, b.pickup_at,
         -- L'e-mail du chauffeur ne porte jamais les adresses du client.
         CASE WHEN q.kind LIKE 'client%' THEN b.pickup_address END, CASE WHEN q.kind LIKE 'client%' THEN b.dropoff_address END,
         CASE WHEN q.kind = 'client_invoice' THEN app.booking_due_cents(b.id) ELSE pv.total_cents END
  FROM claimed q JOIN app.bookings b ON b.id = q.booking_id JOIN app.drivers d ON d.id = b.owner_driver_id JOIN app.profiles p ON p.id = d.id
  LEFT JOIN app.clients c ON c.id = b.client_id LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  ORDER BY q.id;
END $$;

REVOKE ALL ON FUNCTION app.ride_gap(public.geography, public.geography), app.driver_free(uuid, timestamptz, int, public.geography, public.geography),
  app.instant_slot(uuid, timestamptz, int, float8, float8, float8, float8, int, int), app.public_instant(text[], timestamptz, int, float8, float8, float8, float8, int, int),
  app.relay_open(app.bookings, timestamptz), app.request_deadline(app.bookings), app.request_switchable(app.bookings, timestamptz), app.public_request_state(text, timestamptz),
  app.public_booking_request(jsonb), app.public_switch_driver(text, jsonb), app.follow_unanswered(timestamptz), app.queue_booking_emails(), app.claim_email_batch(int) FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.relay_ride(uuid), app.my_relay(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.relay_ride(uuid), app.my_relay(uuid) TO app_user;
COMMIT;
