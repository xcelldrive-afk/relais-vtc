-- Course confirmée au client par XCELL, puis proposée en même temps aux chauffeurs les plus proches (décision de Mehdi du 28/12/2026).
-- Une commande vit ici tant qu'aucun chauffeur ne l'a prise. Le premier qui accepte reçoit une course normale, au même prix, à son nom
-- (source « public » : XCELL compte 15 %, règle déjà en place dans le registre). Le lien de suivi et la référence du client ne changent jamais.
-- Fermé au départ : rien n'est confirmé tant que XCELL n'a pas saisi ses tarifs de zone et ouvert le service.
BEGIN;

-- ─────────── Tarifs de zone et réglages (XCELL seulement) ───────────

CREATE TABLE app.zone_tariffs (
  zone          text PRIMARY KEY CHECK (zone = 'france' OR zone ~ '^region:[a-z]+(-[a-z]+)*$' OR zone ~ '^dep:(0[1-9]|1[0-9]|2[1-9]|2A|2B|[3-8][0-9]|9[0-5])$'),
  base_cents    integer NOT NULL CHECK (base_cents BETWEEN 0 AND 10000),
  per_km_cents  integer NOT NULL CHECK (per_km_cents BETWEEN 1 AND 2000),
  per_min_cents integer NOT NULL DEFAULT 0 CHECK (per_min_cents BETWEEN 0 AND 500),
  minimum_cents integer NOT NULL CHECK (minimum_cents BETWEEN 100 AND 50000),
  night_pct     smallint NOT NULL DEFAULT 0 CHECK (night_pct BETWEEN 0 AND 100),
  night_from    smallint NOT NULL DEFAULT 20 CHECK (night_from BETWEEN 0 AND 23),
  night_to      smallint NOT NULL DEFAULT 7 CHECK (night_to BETWEEN 0 AND 23),
  sunday_pct    smallint NOT NULL DEFAULT 0 CHECK (sunday_pct BETWEEN 0 AND 100),
  van_pct       smallint NOT NULL DEFAULT 0 CHECK (van_pct BETWEEN 0 AND 200),
  options       jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(options) = 'object'),   -- prix en centimes ; absente = non proposée
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (night_from <> night_to)
);
CREATE TABLE app.order_settings (
  only_one   boolean PRIMARY KEY DEFAULT true CHECK (only_one),
  open       boolean NOT NULL DEFAULT false,
  near_h     smallint NOT NULL DEFAULT 2 CHECK (near_h BETWEEN 1 AND 48),       -- délai avec un chauffeur libre à proximité
  far_h      smallint NOT NULL DEFAULT 24 CHECK (far_h BETWEEN 1 AND 168),      -- délai quand personne n'est à proximité
  radius_km  smallint NOT NULL DEFAULT 60 CHECK (radius_km BETWEEN 10 AND 200),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO app.order_settings DEFAULT VALUES;
ALTER TABLE app.drivers ADD COLUMN xcell_rides boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN app.drivers.xcell_rides IS 'Le chauffeur accepte de recevoir les courses confirmées par XCELL (0118).';
GRANT UPDATE (xcell_rides) ON app.drivers TO app_user;

-- ─────────── Commandes, propositions, e-mails ───────────

CREATE TABLE app.orders (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id       uuid NOT NULL UNIQUE,
  fingerprint      text NOT NULL,
  reference        text NOT NULL UNIQUE DEFAULT ('RV-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('app.booking_number_seq')::text, 6, '0')),
  tracking_token   text NOT NULL UNIQUE DEFAULT translate(encode(public.gen_random_bytes(18), 'base64'), '+/', '-_') CHECK (tracking_token ~ '^[A-Za-z0-9_-]{24}$'),
  status           text NOT NULL DEFAULT 'searching' CHECK (status IN ('searching', 'assigned', 'external', 'done', 'cancelled')),
  client_name      text NOT NULL,
  phone            text NOT NULL,
  email            text,
  message          text,
  pickup_address   text NOT NULL, pickup_point geography(Point, 4326) NOT NULL,
  dropoff_address  text NOT NULL, dropoff_point geography(Point, 4326) NOT NULL,
  pickup_at        timestamptz NOT NULL,
  passengers       smallint NOT NULL CHECK (passengers BETWEEN 1 AND 8),
  luggage          smallint NOT NULL CHECK (luggage BETWEEN 0 AND 12),
  vehicle_category app.vehicle_cat NOT NULL DEFAULT 'berline',
  options          jsonb NOT NULL DEFAULT '{}'::jsonb,
  zone             text NOT NULL,
  total_cents      bigint NOT NULL CHECK (total_cents > 0),
  distance_m       integer NOT NULL, duration_s integer NOT NULL,
  breakdown        jsonb NOT NULL DEFAULT '{}'::jsonb,
  booking_id       uuid REFERENCES app.bookings(id),
  external         jsonb,                                  -- chauffeur trouvé hors du réseau : société, téléphone, véhicule, plaque
  cancelled_by     text CHECK (cancelled_by IN ('client', 'xcell')),
  alert_level      smallint NOT NULL DEFAULT 0,
  visit_source     text CHECK (app.visit_source_ok(visit_source)),
  visit_page       text CHECK (app.visit_page_ok(visit_page)),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CHECK ((status = 'assigned') <= (booking_id IS NOT NULL)), CHECK ((status = 'external') <= (external IS NOT NULL))
);
CREATE INDEX ON app.orders (status, pickup_at);
CREATE INDEX ON app.orders (booking_id);
CREATE INDEX ON app.orders (phone, created_at);
CREATE TABLE app.order_offers (
  order_id    uuid NOT NULL REFERENCES app.orders(id) ON DELETE CASCADE,
  driver_id   uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  km          integer CHECK (km >= 0),
  status      text NOT NULL DEFAULT 'offered' CHECK (status IN ('offered', 'accepted', 'declined', 'released', 'closed')),
  offered_at  timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  PRIMARY KEY (order_id, driver_id)
);
CREATE INDEX ON app.order_offers (driver_id) WHERE status = 'offered';
CREATE TABLE app.order_emails (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id   uuid NOT NULL REFERENCES app.orders(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('order_confirmed', 'order_external', 'order_changed', 'order_cancelled', 'order_offer', 'order_alert')),
  profile_id uuid REFERENCES app.profiles(id) ON DELETE CASCADE,   -- NULL : le client
  created_at timestamptz NOT NULL DEFAULT now(), claimed_at timestamptz, sent_at timestamptz, attempts smallint NOT NULL DEFAULT 0
);
CREATE INDEX ON app.order_emails (id) WHERE sent_at IS NULL;
ALTER TABLE app.zone_tariffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.order_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.order_offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.order_emails ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.zone_tariffs, app.order_settings, app.orders, app.order_offers, app.order_emails FROM PUBLIC, app_user;

-- ─────────── Lecture publique (serveur seulement) ───────────

-- Tarif du premier niveau trouvé : département, puis région, puis France entière.
CREATE FUNCTION app.public_zone_tariff(p_zones text[]) RETURNS TABLE (zone text, tariff jsonb, near_h int, far_h int, radius_km int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT z.zone, jsonb_build_object('baseCents', z.base_cents, 'perKmCents', z.per_km_cents, 'perMinCents', z.per_min_cents, 'minimumCents', z.minimum_cents,
      'vanPct', z.van_pct, 'options', z.options,
      'surcharge', jsonb_build_object('nightPct', z.night_pct, 'nightFrom', z.night_from, 'nightTo', z.night_to, 'sundayPct', z.sunday_pct)),
    s.near_h, s.far_h, s.radius_km
  FROM app.zone_tariffs z, app.order_settings s WHERE s.open AND z.zone = ANY (p_zones) ORDER BY array_position(p_zones, z.zone) LIMIT 1
$$;

-- Chauffeurs à qui proposer : où ils travaillent. Aucune position en direct.
CREATE FUNCTION app.order_drivers() RETURNS TABLE (slug text, city text, department text, cities text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.slug, d.city, t.department, COALESCE(t.cities, '{}') FROM app.drivers d LEFT JOIN app.driver_territories t ON t.driver_id = d.id
  WHERE d.status = 'verified' AND d.xcell_rides
$$;

-- Voiture assez grande, options, agenda libre.
CREATE FUNCTION app.order_fits(p_driver uuid, p_at timestamptz, p_duration_s int, p_from public.geography, p_to public.geography, p_passengers int, p_luggage int, p_options jsonb) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM app.drivers d WHERE d.id = p_driver AND d.status = 'verified' AND d.xcell_rides)
    AND EXISTS (SELECT 1 FROM app.vehicles v WHERE v.driver_id = p_driver AND v.is_active AND v.seats >= p_passengers AND COALESCE(v.luggage_capacity, 3) >= p_luggage)
    AND NOT EXISTS (SELECT 1 FROM jsonb_object_keys(COALESCE(p_options, '{}'::jsonb)) k
                    WHERE NOT EXISTS (SELECT 1 FROM app.driver_options o WHERE o.driver_id = p_driver AND o.kind::text = k AND o.available))
    AND app.driver_free(p_driver, p_at, p_duration_s, p_from, p_to)
$$;
CREATE FUNCTION app.order_free_drivers(p_slugs text[], p_at timestamptz, p_duration_s int, from_lon float8, from_lat float8, to_lon float8, to_lat float8, p_passengers int, p_luggage int, p_options jsonb) RETURNS TABLE (slug text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.slug FROM app.drivers d WHERE d.slug = ANY (p_slugs) AND app.order_fits(d.id, p_at, p_duration_s,
    public.ST_SetSRID(public.ST_MakePoint(from_lon, from_lat), 4326)::public.geography, public.ST_SetSRID(public.ST_MakePoint(to_lon, to_lat), 4326)::public.geography, p_passengers, p_luggage, p_options)
$$;

-- ─────────── Propositions ───────────

CREATE FUNCTION app.alert_xcell(o app.orders, p_title text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH a AS (INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    SELECT p.id, 'booking_request', p_title, app.fmt_paris(o.pickup_at) || ' · ' || app.fmt_euros(o.total_cents) || ' · ' || o.reference, '/admin/courses/' || o.id
    FROM app.profiles p WHERE p.role = 'admin' RETURNING recipient_id)
  INSERT INTO app.order_emails (order_id, kind, profile_id) SELECT o.id, 'order_alert', a.recipient_id FROM a
$$;

-- Les plus proches d'abord, dix au plus à la fois. Une réponse déjà donnée est respectée.
CREATE FUNCTION app.offer_order(o app.orders, p_near jsonb, p_check boolean DEFAULT true) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE n int;
BEGIN
  WITH near AS (
    SELECT d.id, (x->>'km')::numeric::int AS km FROM jsonb_array_elements(COALESCE(p_near, '[]'::jsonb)) x JOIN app.drivers d ON d.slug = x->>'slug' AND d.status = 'verified'
    WHERE NOT p_check OR app.order_fits(d.id, o.pickup_at, o.duration_s, o.pickup_point, o.dropoff_point, o.passengers, o.luggage, o.options)
    ORDER BY 2 NULLS LAST, 1 LIMIT 10
  ), sent AS (
    INSERT INTO app.order_offers (order_id, driver_id, km) SELECT o.id, near.id, near.km FROM near
    ON CONFLICT (order_id, driver_id) DO UPDATE SET status = 'offered', offered_at = now(), answered_at = NULL
      WHERE app.order_offers.status = 'closed' OR (NOT p_check AND app.order_offers.status <> 'offered')
    RETURNING driver_id
  ), told AS (
    INSERT INTO app.notifications (recipient_id, kind, title, body, link)
    SELECT driver_id, 'booking_request', 'Course à prendre', app.fmt_paris(o.pickup_at) || ' · ' || app.fmt_euros(o.total_cents) || ' · premier arrivé, premier servi', '/espace/propositions/xcell/' || o.id FROM sent
  ), mailed AS (
    INSERT INTO app.order_emails (order_id, kind, profile_id) SELECT o.id, 'order_offer', driver_id FROM sent
  )
  SELECT count(*) INTO n FROM sent;
  RETURN n;
END $$;

-- ─────────── Commande du client (serveur seulement) ───────────

CREATE FUNCTION app.order_receipt(p_request uuid, p_fingerprint text) RETURNS TABLE (reference text, tracking_token text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE o app.orders;
BEGIN
  SELECT * INTO o FROM app.orders x WHERE x.request_id = p_request;
  IF NOT FOUND THEN RETURN; END IF;
  IF o.fingerprint <> p_fingerprint THEN RAISE EXCEPTION 'Demande déjà utilisée' USING ERRCODE = 'P4090'; END IF;
  RETURN QUERY SELECT o.reference, o.tracking_token;
END $$;

CREATE FUNCTION app.place_order(p jsonb) RETURNS TABLE (reference text, tracking_token text, offered int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
DECLARE o app.orders; s app.order_settings; at timestamptz := (p->>'pickupAt')::timestamptz; v_phone text := p->>'phone'; n int;
BEGIN
  -- Deux envois du même formulaire : la même commande.
  PERFORM pg_advisory_xact_lock(hashtextextended('relais:order:' || (p->>'requestId'), 0));
  IF EXISTS (SELECT 1 FROM app.orders x WHERE x.request_id = (p->>'requestId')::uuid) THEN
    RETURN QUERY SELECT r.reference, r.tracking_token, 0 FROM app.order_receipt((p->>'requestId')::uuid, p->>'fingerprint') r; RETURN;
  END IF;
  SELECT * INTO s FROM app.order_settings;
  IF NOT s.open OR NOT EXISTS (SELECT 1 FROM app.zone_tariffs z WHERE z.zone = p->>'zone') THEN RAISE EXCEPTION 'Service fermé' USING ERRCODE = 'P0118'; END IF;
  IF v_phone IS NULL OR v_phone !~ '^\+[0-9]{8,15}$' THEN RAISE EXCEPTION 'Téléphone invalide' USING ERRCODE = 'P0001'; END IF;
  IF (SELECT count(*) FROM app.orders x WHERE x.phone = v_phone AND x.created_at > now() - interval '24 hours') >= 5 THEN RAISE EXCEPTION 'Trop de demandes' USING ERRCODE = 'P0001'; END IF;
  IF at < now() + s.near_h * interval '1 hour' THEN RAISE EXCEPTION 'Délai trop court' USING ERRCODE = 'P0001'; END IF;
  INSERT INTO app.orders (request_id, fingerprint, client_name, phone, email, message, pickup_address, pickup_point, dropoff_address, dropoff_point, pickup_at,
      passengers, luggage, vehicle_category, options, zone, total_cents, distance_m, duration_s, breakdown)
  VALUES ((p->>'requestId')::uuid, p->>'fingerprint', p->>'clientName', v_phone, NULLIF(p->>'email', ''), NULLIF(p->>'message', ''),
      p->>'pickupLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'pickupLon')::float8, (p->>'pickupLat')::float8), 4326)::public.geography,
      p->>'dropoffLabel', public.ST_SetSRID(public.ST_MakePoint((p->>'dropoffLon')::float8, (p->>'dropoffLat')::float8), 4326)::public.geography, at,
      (p->>'passengers')::smallint, (p->>'luggage')::smallint, COALESCE((p->>'vehicleCategory')::app.vehicle_cat, 'berline'), COALESCE(p->'options', '{}'::jsonb), p->>'zone',
      (p->>'totalCents')::bigint, (p->>'distanceM')::int, (p->>'durationS')::int, COALESCE(p->'breakdown', '{}'::jsonb)) RETURNING * INTO o;
  n := app.offer_order(o, p->'near');
  -- Personne de libre à proximité : XCELL garde le temps de trouver quelqu'un.
  IF n = 0 AND at < now() + s.far_h * interval '1 hour' THEN RAISE EXCEPTION 'Délai trop court' USING ERRCODE = 'P0001'; END IF;
  INSERT INTO app.order_emails (order_id, kind) SELECT o.id, 'order_confirmed' WHERE o.email IS NOT NULL;
  PERFORM app.alert_xcell(o, CASE WHEN n = 0 THEN 'Course confirmée : trouve un chauffeur' ELSE 'Course confirmée, proposée à ' || n || ' chauffeur' || CASE WHEN n > 1 THEN 's' ELSE '' END END);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data) VALUES (NULL, 'order.placed', 'orders', o.id, jsonb_build_object('zone', o.zone, 'offered', n));
  RETURN QUERY SELECT o.reference, o.tracking_token, n;
END $$;

-- Suivi du client tant qu'aucun chauffeur du réseau n'a la course ; ensuite le même lien ouvre la course elle-même.
CREATE FUNCTION app.public_order(p_token text) RETURNS TABLE (reference text, status text, pickup_at timestamptz, pickup_address text, dropoff_address text, total_cents bigint, external jsonb, can_cancel boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT o.reference, o.status, o.pickup_at, o.pickup_address, o.dropoff_address, o.total_cents, CASE WHEN o.status = 'external' THEN o.external END,
    o.status IN ('searching', 'external') AND o.pickup_at > now() + interval '2 hours'
  FROM app.orders o WHERE o.tracking_token = p_token AND o.status IN ('searching', 'external', 'done', 'cancelled')
$$;

CREATE FUNCTION app.close_order(o app.orders, p_by text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  UPDATE app.orders SET status = 'cancelled', cancelled_by = p_by WHERE id = o.id;
  UPDATE app.order_offers SET status = 'closed' WHERE order_id = o.id AND status = 'offered';
  DELETE FROM app.notifications WHERE link = '/espace/propositions/xcell/' || o.id;
  DELETE FROM app.order_emails WHERE order_id = o.id AND sent_at IS NULL;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (app.current_user_id(), 'order.cancelled_by_' || p_by, 'orders', o.id);
END $$;

CREATE FUNCTION app.public_cancel_order(p_token text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE o app.orders;
BEGIN
  SELECT * INTO o FROM app.orders WHERE tracking_token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF o.status NOT IN ('searching', 'external') OR o.pickup_at <= now() + interval '2 hours' THEN RAISE EXCEPTION 'Annulation en ligne impossible' USING ERRCODE = 'P0001'; END IF;
  PERFORM app.close_order(o, 'client');
  PERFORM app.alert_xcell(o, CASE WHEN o.status = 'external' THEN 'Course annulée par le client : préviens le chauffeur' ELSE 'Course annulée par le client' END);
  RETURN o.reference;
END $$;

-- ─────────── Chauffeur ───────────

CREATE FUNCTION app.my_order_offers() RETURNS TABLE (order_id uuid, reference text, pickup_at timestamptz, pickup_address text, dropoff_address text, passengers int, luggage int,
  vehicle_category app.vehicle_cat, options jsonb, total_cents bigint, distance_m int, duration_s int, km int, free boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT o.id, o.reference, o.pickup_at, o.pickup_address, o.dropoff_address, o.passengers::int, o.luggage::int, o.vehicle_category, o.options, o.total_cents, o.distance_m, o.duration_s, f.km,
    app.driver_free(f.driver_id, o.pickup_at, o.duration_s, o.pickup_point, o.dropoff_point)
  FROM app.order_offers f JOIN app.orders o ON o.id = f.order_id
  WHERE f.driver_id = app.current_user_id() AND f.status = 'offered' AND o.status = 'searching' AND o.pickup_at > now() AND app.is_verified_driver(f.driver_id)
  ORDER BY o.pickup_at
$$;

CREATE FUNCTION app.decline_order(p_order uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE o app.orders;
BEGIN
  SELECT * INTO o FROM app.orders WHERE id = p_order FOR UPDATE;
  UPDATE app.order_offers SET status = 'declined', answered_at = now() WHERE order_id = p_order AND driver_id = app.current_user_id() AND status = 'offered';
  IF NOT FOUND THEN RETURN; END IF;
  DELETE FROM app.notifications WHERE link = '/espace/propositions/xcell/' || p_order AND recipient_id = app.current_user_id();
  IF o.status = 'searching' AND NOT EXISTS (SELECT 1 FROM app.order_offers f WHERE f.order_id = p_order AND f.status = 'offered') THEN
    PERFORM app.alert_xcell(o, 'Plus aucun chauffeur en lice : trouve quelqu''un');
  END IF;
END $$;

-- Premier qui accepte. La course créée garde la référence, le lien et le prix du client.
CREATE FUNCTION app.accept_order(p_order uuid, p_force boolean DEFAULT false) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); o app.orders; cid uuid; bid uuid := gen_random_uuid(); pvid uuid := gen_random_uuid();
BEGIN
  IF me IS NULL OR NOT app.is_verified_driver(me) THEN RAISE EXCEPTION 'Réservé aux chauffeurs vérifiés' USING ERRCODE = '42501'; END IF;
  SELECT * INTO o FROM app.orders WHERE id = p_order FOR UPDATE;
  -- Deux appuis : la même course.
  IF o.status = 'assigned' AND EXISTS (SELECT 1 FROM app.bookings b WHERE b.id = o.booking_id AND b.owner_driver_id = me) THEN RETURN o.booking_id; END IF;
  IF o.id IS NULL OR o.status <> 'searching' OR o.pickup_at <= now() OR NOT EXISTS (SELECT 1 FROM app.order_offers f WHERE f.order_id = o.id AND f.driver_id = me AND f.status = 'offered') THEN
    RAISE EXCEPTION 'Course déjà prise' USING ERRCODE = 'P0118';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('relais:driver:agenda:' || me::text, 0));
  IF NOT p_force AND NOT app.driver_free(me, o.pickup_at, o.duration_s, o.pickup_point, o.dropoff_point) THEN RAISE EXCEPTION 'Agenda occupé' USING ERRCODE = 'P0119'; END IF;
  SELECT c.id INTO cid FROM app.clients c WHERE c.owner_driver_id = me AND c.phone = o.phone AND NOT EXISTS (SELECT 1 FROM app.client_account_links l WHERE l.client_id = c.id) ORDER BY c.created_at LIMIT 1;
  IF cid IS NULL THEN INSERT INTO app.clients (owner_driver_id, full_name, phone, email, notes) VALUES (me, o.client_name, o.phone, o.email, 'Client venu par Relais VTC') RETURNING id INTO cid; END IF;
  PERFORM set_config('app.order', '1', true);
  INSERT INTO app.bookings (id, reference, tracking_token, owner_driver_id, client_id, source, status, pickup_address, pickup_point, dropoff_address, dropoff_point, pickup_at, passengers, luggage, vehicle_category, client_message, channel)
  VALUES (bid, o.reference, o.tracking_token, me, cid, 'public', 'draft', o.pickup_address, o.pickup_point, o.dropoff_address, o.dropoff_point, o.pickup_at, o.passengers, o.luggage, o.vehicle_category, o.message, 'page');
  INSERT INTO app.booking_passengers (booking_id, full_name, phone) VALUES (bid, o.client_name, o.phone);
  INSERT INTO app.booking_options (booking_id, kind, quantity) SELECT bid, key::app.option_kind, value::int FROM jsonb_each_text(o.options);
  INSERT INTO app.price_versions (id, booking_id, total_cents, distance_m, duration_s, breakdown, created_by) VALUES (pvid, bid, o.total_cents, o.distance_m, o.duration_s, o.breakdown, me);
  UPDATE app.bookings SET price_version_id = pvid WHERE id = bid;
  UPDATE app.bookings SET status = 'confirmed' WHERE id = bid;
  UPDATE app.bookings SET status = 'accepted', assigned_driver_id = me WHERE id = bid;
  PERFORM set_config('app.order', '', true);
  INSERT INTO app.booking_visits (booking_id, source, page, created_at) SELECT bid, o.visit_source, o.visit_page, o.created_at WHERE o.visit_source IS NOT NULL AND o.visit_page IS NOT NULL;
  UPDATE app.orders SET status = 'assigned', booking_id = bid WHERE id = o.id RETURNING * INTO o;
  UPDATE app.order_offers SET status = CASE WHEN driver_id = me THEN 'accepted' ELSE 'closed' END, answered_at = CASE WHEN driver_id = me THEN now() END WHERE order_id = o.id AND status = 'offered';
  DELETE FROM app.notifications WHERE link = '/espace/propositions/xcell/' || o.id;
  DELETE FROM app.order_emails WHERE order_id = o.id AND sent_at IS NULL AND kind <> 'order_confirmed';
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  SELECT p.id, 'offer_accepted', 'Chauffeur trouvé', (SELECT company_name FROM app.drivers WHERE id = me) || ' · ' || app.fmt_paris(o.pickup_at) || ' · ' || o.reference, '/admin/courses/' || o.id FROM app.profiles p WHERE p.role = 'admin';
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data) VALUES (me, 'order.accepted', 'orders', o.id, jsonb_build_object('booking', bid));
  RETURN bid;
END $$;

CREATE FUNCTION app.my_order(p_booking uuid) RETURNS TABLE (order_id uuid, can_release boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT o.id, b.status IN ('confirmed', 'accepted') AND b.pickup_at > now() + interval '70 minutes' FROM app.orders o JOIN app.bookings b ON b.id = o.booking_id
  WHERE b.id = p_booking AND b.owner_driver_id = app.current_user_id()
$$;

-- « Je ne peux pas la faire » : le client garde sa confirmation, la course repart chez les autres et chez XCELL. L'ancien chauffeur ne garde rien du client.
CREATE FUNCTION app.release_order(p_booking uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); o app.orders; b app.bookings; near jsonb;
BEGIN
  SELECT * INTO o FROM app.orders WHERE booking_id = p_booking FOR UPDATE;
  SELECT * INTO b FROM app.bookings WHERE id = p_booking FOR UPDATE;
  IF o.id IS NULL OR me IS NULL OR b.owner_driver_id <> me THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF b.status NOT IN ('confirmed', 'accepted') THEN RAISE EXCEPTION 'Course impossible à passer' USING ERRCODE = 'P0001'; END IF;
  IF b.pickup_at <= now() + interval '70 minutes' THEN RAISE EXCEPTION 'Départ trop proche' USING ERRCODE = 'P0117'; END IF;
  PERFORM set_config('app.cancelled_by', 'replaced', true);
  UPDATE app.bookings SET status = 'cancelled', reference = 'RV-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('app.booking_number_seq')::text, 6, '0'),
    tracking_token = translate(encode(public.gen_random_bytes(18), 'base64'), '+/', '-_') WHERE id = b.id;
  PERFORM set_config('app.cancelled_by', '', true);
  -- L'heure a pu être changée avec le client.
  UPDATE app.orders SET status = 'searching', booking_id = NULL, pickup_at = b.pickup_at, alert_level = 0 WHERE id = o.id RETURNING * INTO o;
  UPDATE app.order_offers SET status = 'released', answered_at = now() WHERE order_id = o.id AND driver_id = me;
  PERFORM app.erase_ride_traces(ARRAY[b.id]);
  DELETE FROM app.booking_visits WHERE booking_id = b.id;
  UPDATE app.clients c SET full_name = 'Client effacé', phone = NULL, email = NULL, notes = NULL
   WHERE c.id = b.client_id AND c.notes = 'Client venu par Relais VTC' AND NOT EXISTS (SELECT 1 FROM app.bookings x WHERE x.client_id = c.id AND x.id <> b.id);
  SELECT jsonb_agg(jsonb_build_object('slug', d.slug, 'km', f.km)) INTO near FROM app.order_offers f JOIN app.drivers d ON d.id = f.driver_id WHERE f.order_id = o.id AND f.status = 'closed';
  PERFORM app.offer_order(o, near);
  PERFORM app.alert_xcell(o, 'Un chauffeur se désiste : trouve un remplaçant');
  INSERT INTO app.order_emails (order_id, kind) SELECT o.id, 'order_changed' WHERE o.email IS NOT NULL;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (me, 'order.released', 'orders', o.id);
END $$;

-- Une course XCELL ne s'annule pas dans le dos du client et ne se repartage pas ; l'issue de la course clôt la commande.
CREATE FUNCTION app.order_ride_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE who text := COALESCE(current_setting('app.cancelled_by', true), '');
BEGIN
  IF NEW.source <> 'public' OR NEW.status IS NOT DISTINCT FROM OLD.status OR NOT EXISTS (SELECT 1 FROM app.orders o WHERE o.booking_id = NEW.id) THEN RETURN NEW; END IF;
  IF NEW.status = 'cancelled' AND who NOT IN ('client', 'replaced', 'xcell') THEN RAISE EXCEPTION 'Passe la main au lieu d''annuler' USING ERRCODE = 'P0118'; END IF;
  IF NEW.status = 'cancelled' AND who = 'client' THEN UPDATE app.orders SET status = 'cancelled', cancelled_by = 'client' WHERE booking_id = NEW.id;
  ELSIF NEW.status IN ('completed', 'no_show') THEN UPDATE app.orders SET status = 'done' WHERE booking_id = NEW.id; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER order_ride_guard BEFORE UPDATE OF status ON app.bookings FOR EACH ROW EXECUTE FUNCTION app.order_ride_guard();
CREATE FUNCTION app.order_share_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM app.orders o WHERE o.booking_id = NEW.booking_id) THEN RAISE EXCEPTION 'Une course XCELL ne se partage pas' USING ERRCODE = 'P0001'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER order_share_guard BEFORE INSERT ON app.shares FOR EACH ROW EXECUTE FUNCTION app.order_share_guard();

-- ─────────── XCELL ───────────

CREATE FUNCTION app.require_admin() RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF; END $$;

CREATE FUNCTION app.admin_orders(p_order uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  PERFORM app.require_admin();
  RETURN (SELECT COALESCE(jsonb_agg(x.j ORDER BY x.late, x.at), '[]'::jsonb) FROM (
    SELECT (o.status <> 'searching') AS late, o.pickup_at AS at, jsonb_build_object('id', o.id, 'reference', o.reference, 'token', o.tracking_token, 'status', o.status, 'cancelledBy', o.cancelled_by,
      'clientName', o.client_name, 'phone', o.phone, 'email', o.email, 'message', o.message, 'pickup', o.pickup_address, 'dropoff', o.dropoff_address,
      'pickupLon', public.ST_X(o.pickup_point::public.geometry), 'pickupLat', public.ST_Y(o.pickup_point::public.geometry), 'pickupAt', o.pickup_at, 'createdAt', o.created_at,
      'passengers', o.passengers, 'luggage', o.luggage, 'vehicle', o.vehicle_category, 'options', o.options, 'totalCents', o.total_cents, 'distanceM', o.distance_m, 'external', o.external,
      'driver', (SELECT d.company_name FROM app.bookings b JOIN app.drivers d ON d.id = b.owner_driver_id WHERE b.id = o.booking_id),
      'offers', (SELECT COALESCE(jsonb_agg(jsonb_build_object('slug', d.slug, 'company', d.company_name, 'phone', p.phone, 'km', f.km, 'status', f.status) ORDER BY f.km NULLS LAST), '[]'::jsonb)
                 FROM app.order_offers f JOIN app.drivers d ON d.id = f.driver_id JOIN app.profiles p ON p.id = d.id WHERE f.order_id = o.id)) AS j
    FROM app.orders o WHERE CASE WHEN p_order IS NOT NULL THEN o.id = p_order ELSE o.status = 'searching' OR o.pickup_at > now() - interval '30 days' END
    ORDER BY (o.status <> 'searching'), o.pickup_at DESC LIMIT 200) x);
END $$;

-- Élargir aux chauffeurs plus loin, ou proposer à un chauffeur précis même s'il n'avait pas été retenu (il reste libre de refuser).
CREATE FUNCTION app.admin_offer_order(p_order uuid, p_near jsonb, p_check boolean DEFAULT true) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE o app.orders;
BEGIN
  PERFORM app.require_admin();
  SELECT * INTO o FROM app.orders WHERE id = p_order AND status = 'searching' AND pickup_at > now() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course déjà attribuée ou passée' USING ERRCODE = 'P0118'; END IF;
  RETURN app.offer_order(o, p_near, p_check);
END $$;

-- Chauffeur trouvé hors du réseau. XCELL certifie avoir vérifié sa carte et son inscription.
CREATE FUNCTION app.admin_external_order(p_order uuid, p_external jsonb, p_checked boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE o app.orders; e jsonb;
BEGIN
  PERFORM app.require_admin();
  IF p_checked IS NOT TRUE THEN RAISE EXCEPTION 'Vérifie la carte VTC' USING ERRCODE = '22023'; END IF;
  e := jsonb_build_object('company', left(btrim(p_external->>'company'), 80), 'phone', p_external->>'phone', 'vehicle', left(btrim(p_external->>'vehicle'), 80), 'plate', left(btrim(p_external->>'plate'), 15));
  IF COALESCE(length(e->>'company'), 0) < 2 OR COALESCE(e->>'phone', '') !~ '^\+[0-9]{8,15}$' OR COALESCE(length(e->>'vehicle'), 0) < 2 THEN RAISE EXCEPTION 'Chauffeur incomplet' USING ERRCODE = '22023'; END IF;
  SELECT * INTO o FROM app.orders WHERE id = p_order AND status IN ('searching', 'external') AND pickup_at > now() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course déjà attribuée ou passée' USING ERRCODE = 'P0118'; END IF;
  UPDATE app.orders SET status = 'external', external = e WHERE id = o.id;
  UPDATE app.order_offers SET status = 'closed' WHERE order_id = o.id AND status = 'offered';
  DELETE FROM app.notifications WHERE link = '/espace/propositions/xcell/' || o.id;
  DELETE FROM app.order_emails WHERE order_id = o.id AND sent_at IS NULL AND kind <> 'order_confirmed';
  INSERT INTO app.order_emails (order_id, kind) SELECT o.id, 'order_external' WHERE o.email IS NOT NULL;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data) VALUES (app.current_user_id(), 'order.external', 'orders', o.id, jsonb_build_object('company', e->>'company', 'checked', true));
END $$;

-- Dernier recours : le client est prévenu et ne paie rien.
CREATE FUNCTION app.admin_cancel_order(p_order uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE o app.orders;
BEGIN
  PERFORM app.require_admin();
  SELECT * INTO o FROM app.orders WHERE id = p_order AND status IN ('searching', 'external') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course déjà attribuée ou close' USING ERRCODE = 'P0118'; END IF;
  PERFORM app.close_order(o, 'xcell');
  INSERT INTO app.order_emails (order_id, kind) SELECT o.id, 'order_cancelled' WHERE o.email IS NOT NULL;
END $$;

CREATE FUNCTION app.admin_zone_tariffs() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  PERFORM app.require_admin();
  RETURN jsonb_build_object('settings', (SELECT to_jsonb(s) - 'only_one' FROM app.order_settings s), 'zones', (SELECT COALESCE(jsonb_agg(to_jsonb(z) ORDER BY z.zone <> 'france', z.zone), '[]'::jsonb) FROM app.zone_tariffs z));
END $$;
CREATE FUNCTION app.admin_save_zone(p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE old jsonb; z app.zone_tariffs;
BEGIN
  PERFORM app.require_admin();
  SELECT to_jsonb(x) INTO old FROM app.zone_tariffs x WHERE x.zone = p->>'zone';
  IF EXISTS (SELECT 1 FROM jsonb_each(COALESCE(p->'options', '{}'::jsonb)) k WHERE k.key NOT IN ('baby_seat', 'child_seat', 'booster', 'welcome_sign', 'pet') OR jsonb_typeof(k.value) <> 'number' OR k.value::text::numeric NOT BETWEEN 0 AND 20000) THEN
    RAISE EXCEPTION 'Option à revoir' USING ERRCODE = '22023';
  END IF;
  z := jsonb_populate_record(NULL::app.zone_tariffs, p || jsonb_build_object('updated_at', now(), 'options', COALESCE(p->'options', '{}'::jsonb)));
  INSERT INTO app.zone_tariffs SELECT z.* ON CONFLICT (zone) DO UPDATE SET base_cents = z.base_cents, per_km_cents = z.per_km_cents, per_min_cents = z.per_min_cents, minimum_cents = z.minimum_cents,
    night_pct = z.night_pct, night_from = z.night_from, night_to = z.night_to, sunday_pct = z.sunday_pct, van_pct = z.van_pct, options = z.options, updated_at = now();
  INSERT INTO app.audit_logs (actor_id, action, entity, data) VALUES (app.current_user_id(), 'zone_tariff.saved', 'zone_tariffs', jsonb_build_object('zone', z.zone, 'before', old, 'after', to_jsonb(z)));
END $$;
CREATE FUNCTION app.admin_delete_zone(p_zone text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE old jsonb;
BEGIN
  PERFORM app.require_admin();
  DELETE FROM app.zone_tariffs x WHERE x.zone = p_zone RETURNING to_jsonb(x) INTO old;
  IF old IS NULL THEN RETURN; END IF;
  INSERT INTO app.audit_logs (actor_id, action, entity, data) VALUES (app.current_user_id(), 'zone_tariff.deleted', 'zone_tariffs', jsonb_build_object('before', old));
  -- Plus aucun tarif : rien ne peut être confirmé.
  UPDATE app.order_settings SET open = false WHERE NOT EXISTS (SELECT 1 FROM app.zone_tariffs);
END $$;
CREATE FUNCTION app.admin_order_settings(p_open boolean, p_near int, p_far int, p_radius int) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  PERFORM app.require_admin();
  IF p_open AND NOT EXISTS (SELECT 1 FROM app.zone_tariffs) THEN RAISE EXCEPTION 'Saisis d''abord un tarif' USING ERRCODE = '22023'; END IF;
  IF p_far < p_near THEN RAISE EXCEPTION 'Délais à revoir' USING ERRCODE = '22023'; END IF;
  UPDATE app.order_settings SET open = p_open, near_h = p_near, far_h = p_far, radius_km = p_radius, updated_at = now();
  INSERT INTO app.audit_logs (actor_id, action, entity, data) VALUES (app.current_user_id(), 'order_settings.saved', 'order_settings', jsonb_build_object('open', p_open, 'near_h', p_near, 'far_h', p_far, 'radius_km', p_radius));
END $$;

-- ─────────── Relances, e-mails, conservation (serveur seulement) ───────────

-- Sans chauffeur : XCELL est relancé une fois à chaque palier, de plus en plus près du départ. Une course faite par un chauffeur extérieur se clôt après le trajet.
CREATE FUNCTION app.follow_orders(p_now timestamptz DEFAULT now()) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE o app.orders; lvl int; n int := 0;
BEGIN
  UPDATE app.orders SET status = 'done' WHERE status = 'external' AND pickup_at + (duration_s + 7200) * interval '1 second' < p_now;
  FOR o IN SELECT * FROM app.orders x WHERE x.status = 'searching' AND x.pickup_at > p_now AND x.created_at < p_now - interval '20 minutes' ORDER BY x.pickup_at LIMIT 200 FOR UPDATE SKIP LOCKED LOOP
    lvl := CASE WHEN o.pickup_at < p_now + interval '3 hours' THEN 4 WHEN o.pickup_at < p_now + interval '6 hours' THEN 3 WHEN o.pickup_at < p_now + interval '24 hours' THEN 2 ELSE 1 END;
    CONTINUE WHEN lvl <= o.alert_level;
    UPDATE app.orders SET alert_level = lvl WHERE id = o.id;
    PERFORM app.alert_xcell(o, CASE WHEN lvl = 1 THEN 'Toujours pas de chauffeur' ELSE 'Départ dans moins de ' || (ARRAY[24, 6, 3])[lvl - 1] || ' h, sans chauffeur' END);
    n := n + 1;
  END LOOP;
  RETURN n;
END $$;

CREATE FUNCTION app.claim_order_emails(p_limit int DEFAULT 50) RETURNS TABLE (id bigint, kind text, to_email text, to_name text, company text, reference text, order_id uuid, tracking_token text,
  pickup_at timestamptz, pickup_address text, dropoff_address text, total_cents bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
BEGIN
  DELETE FROM app.order_emails q USING app.orders o WHERE o.id = q.order_id AND (q.created_at < now() - interval '30 days' OR (q.sent_at IS NULL AND (o.pickup_at < now() OR q.created_at < now() - interval '24 hours'
    OR (q.kind IN ('order_offer', 'order_changed') AND o.status <> 'searching')
    OR (q.profile_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM app.profiles p LEFT JOIN app.drivers d ON d.id = p.id WHERE p.id = q.profile_id AND p.email LIKE '%_@_%' AND (q.kind = 'order_alert' OR d.email_alerts))))));
  RETURN QUERY WITH picked AS (
    SELECT q.id FROM app.order_emails q WHERE q.sent_at IS NULL AND q.attempts < 3 AND (q.claimed_at IS NULL OR q.claimed_at < now() - interval '5 minutes') ORDER BY q.id LIMIT least(greatest(p_limit, 1), 100) FOR UPDATE SKIP LOCKED
  ), claimed AS (UPDATE app.order_emails q SET claimed_at = now(), attempts = q.attempts + 1 FROM picked WHERE q.id = picked.id RETURNING q.id, q.kind, q.order_id, q.profile_id)
  SELECT q.id, q.kind, COALESCE(p.email, o.email), COALESCE(p.display_name, o.client_name), COALESCE(o.external->>'company', 'Relais VTC'), o.reference, o.id, CASE WHEN q.profile_id IS NULL THEN o.tracking_token END, o.pickup_at,
    CASE WHEN q.profile_id IS NULL THEN o.pickup_address END, CASE WHEN q.profile_id IS NULL THEN o.dropoff_address END, o.total_cents
  FROM claimed q JOIN app.orders o ON o.id = q.order_id LEFT JOIN app.profiles p ON p.id = q.profile_id ORDER BY q.id;
END $$;
CREATE FUNCTION app.order_email_sent(p_id bigint) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$ UPDATE app.order_emails SET sent_at = now() WHERE id = p_id $$;

-- Mêmes durées que 0114 : commande annulée, 1 an ; commande faite, 3 ans. La course et ses factures suivent leurs propres règles.
CREATE FUNCTION app.erase_old_orders(p_now timestamptz DEFAULT now()) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE n int;
BEGIN
  DELETE FROM app.orders o WHERE o.id IN (SELECT x.id FROM app.orders x WHERE x.pickup_at < p_now - CASE WHEN x.status IN ('cancelled', 'searching') THEN interval '1 year' ELSE interval '3 years' END ORDER BY x.pickup_at LIMIT 500);
  GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $$;

-- Le client reçoit « chauffeur trouvé », pas une deuxième confirmation.
ALTER TABLE app.email_queue DROP CONSTRAINT email_queue_kind_check;
ALTER TABLE app.email_queue ADD CONSTRAINT email_queue_kind_check
  CHECK (kind IN ('driver_request', 'driver_cancelled', 'client_received', 'client_confirmed', 'client_cancelled', 'client_rescheduled', 'client_alternatives', 'client_invoice', 'driver_issue', 'client_issue_answer', 'driver_confirmed', 'client_relay', 'client_driver_found'));
CREATE OR REPLACE FUNCTION app.queue_booking_emails() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  kinds text[] := '{}';
  who text := COALESCE(current_setting('app.cancelled_by', true), '');
  instant boolean := COALESCE(current_setting('app.instant', true), '') = '1';
  ordered boolean := COALESCE(current_setting('app.order', true), '') = '1';
BEGIN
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
    OR (q.kind IN ('client_confirmed', 'client_rescheduled', 'driver_confirmed', 'client_relay', 'client_driver_found') AND b.status NOT IN ('confirmed', 'accepted'))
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
-- La source d'une visite suit la commande, puis la course.
CREATE OR REPLACE FUNCTION app.note_booking_visit(p_reference text, p_source text, p_page text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  UPDATE app.orders SET visit_source = p_source, visit_page = p_page WHERE reference = p_reference AND booking_id IS NULL AND visit_source IS NULL;
  INSERT INTO app.booking_visits (booking_id, source, page) SELECT b.id, p_source, p_page FROM app.bookings b WHERE b.reference = p_reference
  ON CONFLICT (booking_id) DO NOTHING;
$$;
CREATE OR REPLACE FUNCTION app.admin_acquisition(p_days int) RETURNS TABLE (source text, page text, arrivals bigint, requests bigint, confirmed bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE since date;
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF p_days IS NULL OR p_days NOT BETWEEN 1 AND 366 THEN RAISE EXCEPTION 'Période à revoir' USING ERRCODE = '22023'; END IF;
  since := (now() AT TIME ZONE 'Europe/Paris')::date - (p_days - 1);
  RETURN QUERY SELECT x.s, x.p, sum(x.a)::bigint, sum(x.r)::bigint, sum(x.c)::bigint FROM (
    SELECT v.source AS s, v.page AS p, v.arrivals AS a, 0 AS r, 0 AS c FROM app.visit_days v WHERE v.day >= since
    UNION ALL
    SELECT bv.source, bv.page, 0, 1, CASE WHEN b.status IN ('confirmed', 'accepted', 'en_route', 'arrived', 'on_board', 'completed') THEN 1 ELSE 0 END
      FROM app.booking_visits bv JOIN app.bookings b ON b.id = bv.booking_id WHERE (bv.created_at AT TIME ZONE 'Europe/Paris')::date >= since
    UNION ALL
    SELECT o.visit_source, o.visit_page, 0, 1, CASE WHEN o.status <> 'cancelled' THEN 1 ELSE 0 END
      FROM app.orders o WHERE o.booking_id IS NULL AND o.visit_source IS NOT NULL AND o.visit_page IS NOT NULL AND (o.created_at AT TIME ZONE 'Europe/Paris')::date >= since
  ) x GROUP BY x.s, x.p ORDER BY 3 DESC, 1, 2;
END $$;

REVOKE ALL ON FUNCTION app.public_zone_tariff(text[]), app.order_drivers(), app.order_fits(uuid, timestamptz, int, public.geography, public.geography, int, int, jsonb),
  app.order_free_drivers(text[], timestamptz, int, float8, float8, float8, float8, int, int, jsonb), app.alert_xcell(app.orders, text), app.offer_order(app.orders, jsonb, boolean),
  app.order_receipt(uuid, text), app.place_order(jsonb), app.public_order(text), app.close_order(app.orders, text), app.public_cancel_order(text), app.order_ride_guard(), app.order_share_guard(),
  app.follow_orders(timestamptz), app.claim_order_emails(int), app.order_email_sent(bigint), app.erase_old_orders(timestamptz), app.require_admin(), app.queue_booking_emails(), app.claim_email_batch(int) FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.my_order_offers(), app.decline_order(uuid), app.accept_order(uuid, boolean), app.my_order(uuid), app.release_order(uuid), app.admin_orders(uuid), app.admin_offer_order(uuid, jsonb, boolean),
  app.admin_external_order(uuid, jsonb, boolean), app.admin_cancel_order(uuid), app.admin_zone_tariffs(), app.admin_save_zone(jsonb), app.admin_delete_zone(text), app.admin_order_settings(boolean, int, int, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_order_offers(), app.decline_order(uuid), app.accept_order(uuid, boolean), app.my_order(uuid), app.release_order(uuid), app.admin_orders(uuid), app.admin_offer_order(uuid, jsonb, boolean),
  app.admin_external_order(uuid, jsonb, boolean), app.admin_cancel_order(uuid), app.admin_zone_tariffs(), app.admin_save_zone(jsonb), app.admin_delete_zone(text), app.admin_order_settings(boolean, int, int, int) TO app_user;
COMMIT;
