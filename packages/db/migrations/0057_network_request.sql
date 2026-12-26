-- La demande réseau reste rattachée à la fiche et au chauffeur référent.
BEGIN;
CREATE TABLE app.booking_network_preferences(
  booking_id uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE
);
ALTER TABLE app.booking_network_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.booking_network_preferences FROM PUBLIC,app_user;

CREATE FUNCTION app.booking_network_requested(p_booking uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
  SELECT EXISTS(SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id=b.id)
  FROM app.bookings b WHERE b.id=p_booking AND (b.owner_driver_id=app.current_user_id() OR b.assigned_driver_id=app.current_user_id())
$$;

-- Aucun démarrage par le chauffeur référent pour une demande explicitement destinée au réseau.
CREATE FUNCTION app.network_ride_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF NEW.client_id IS DISTINCT FROM OLD.client_id AND EXISTS(SELECT 1 FROM app.passenger_booking_accounts m WHERE m.booking_id=NEW.id) THEN
   RAISE EXCEPTION 'Le compte passager conserve sa fiche d’origine' USING ERRCODE='P0001';
 END IF;
 IF NEW.status IN ('accepted','en_route','arrived','on_board','completed') AND
    (NEW.assigned_driver_id IS NULL OR NEW.assigned_driver_id=NEW.owner_driver_id) AND
    EXISTS(SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id=NEW.id) THEN
   RAISE EXCEPTION 'Le passager a demandé un chauffeur du réseau' USING ERRCODE='P0001';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER network_ride_guard BEFORE UPDATE OF status,assigned_driver_id,client_id ON app.bookings FOR EACH ROW EXECUTE FUNCTION app.network_ride_guard();

CREATE FUNCTION app.public_network_tracking(p_token text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT CASE WHEN b.status IN ('cancelled','no_show','completed') THEN 'closed'
   WHEN b.assigned_driver_id IS NOT NULL AND b.assigned_driver_id<>b.owner_driver_id THEN 'assigned'
   WHEN b.status='confirmed' THEN 'pending' ELSE 'requested' END
 FROM app.booking_network_preferences n JOIN app.bookings b ON b.id=n.booking_id WHERE b.tracking_token=p_token
$$;
REVOKE ALL ON FUNCTION app.booking_network_requested(uuid),app.network_ride_guard(),app.public_network_tracking(text) FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.booking_network_requested(uuid) TO app_user;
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

  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  VALUES (d.id, 'booking_request', 'Nouvelle demande de réservation',
          (p->>'clientName') || ' · ' || app.fmt_paris(pickup) || ' · ' || app.fmt_euros((p->>'totalCents')::bigint)
            || COALESCE(' · via ' || pname, ''),
          '/espace/courses/' || bid);
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id, data)
  VALUES (NULL, 'booking.requested', 'bookings', bid, jsonb_build_object('slug', d.slug, 'partner_id', pid, 'channel', v_channel, 'account_linked', linked_account IS NOT NULL, 'network_requested',network_requested));

  booking_id := bid;
  reference := ref;
  RETURN NEXT;
END $$;

CREATE OR REPLACE FUNCTION app.passenger_own_bookings(p_view text DEFAULT 'upcoming',p_page int DEFAULT 1)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
  IF app.current_user_id() IS NULL THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
  IF p_view IS NULL OR p_view NOT IN ('upcoming','past') OR p_page IS NULL OR p_page NOT BETWEEN 1 AND 9999 THEN
    RAISE EXCEPTION 'Vue invalide' USING ERRCODE='22023';
  END IF;
  RETURN (
    WITH mine AS MATERIALIZED (
      SELECT b.id,b.reference,b.pickup_at,b.status,b.pickup_address AS pickup,b.dropoff_address AS dropoff,
        d.company_name AS company,b.tracking_token,
        EXISTS(SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id=b.id) AS network_requested,
        (b.status='confirmed' AND b.assigned_driver_id IS NULL AND EXISTS(SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id=b.id)) AS network_pending,
        CASE WHEN b.status IN ('en_route','arrived','on_board') OR
          (b.pickup_at>=now() AND b.status IN ('draft','quoted','confirmed','accepted')) THEN 'upcoming' ELSE 'past' END AS phase
      FROM app.passenger_booking_accounts pa JOIN app.bookings b ON b.id=pa.booking_id
      JOIN app.drivers d ON d.id=b.owner_driver_id WHERE pa.passenger_user_id=app.current_user_id()
    ), selected AS (
      SELECT * FROM mine WHERE phase=p_view
      ORDER BY CASE WHEN p_view='upcoming' THEN pickup_at END ASC,pickup_at DESC,id LIMIT 30 OFFSET (p_page-1)*30
    )
    SELECT jsonb_build_object(
      'counts',(SELECT jsonb_build_object('upcoming',count(*) FILTER(WHERE phase='upcoming'),'past',count(*) FILTER(WHERE phase='past')) FROM mine),
      'items',coalesce((SELECT jsonb_agg(jsonb_build_object('reference',reference,'pickup_at',pickup_at,'status',status,'pickup',pickup,'dropoff',dropoff,
        'company',company,'tracking_token',tracking_token,'network_requested',network_requested,'network_pending',network_pending) ORDER BY CASE WHEN p_view='upcoming' THEN pickup_at END ASC,pickup_at DESC,id) FROM selected),'[]'::jsonb)
    )
  );
END $$;
CREATE OR REPLACE FUNCTION app.admin_dispatch_queue(p_view text DEFAULT 'action', p_page int DEFAULT 1)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  observed_at timestamptz := statement_timestamp();
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501'; END IF;
  IF p_view IS NULL OR p_view NOT IN ('action','attente','toutes') OR p_page IS NULL OR p_page NOT BETWEEN 1 AND 9999 THEN
    RAISE EXCEPTION 'Vue invalide' USING ERRCODE = '22023';
  END IF;
  RETURN (
    WITH queue AS MATERIALIZED (
      SELECT b.id, b.reference, b.pickup_at,
        EXISTS(SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id=b.id) AS network_requested,
        b.pickup_at <= observed_at + interval '1 hour' AS urgent,
        CASE WHEN active.is_pilot THEN active.expires_at END AS expires_at,
        CASE
          WHEN active.id IS NOT NULL AND NOT active.is_pilot THEN 'partage_existant'
          WHEN active.id IS NOT NULL AND active.expires_at <= observed_at THEN 'expiree'
          WHEN active.id IS NOT NULL THEN 'attente'
          WHEN NOT EXISTS(SELECT 1 FROM app.booking_dispatch_commission_choices c WHERE c.booking_id=b.id) THEN 'commission_attente'
          WHEN history.id IS NOT NULL THEN 'reproposer'
          ELSE 'sans_offre'
        END AS status
      FROM app.bookings b
      LEFT JOIN LATERAL (
        SELECT s.id, s.status, s.expires_at,
          EXISTS (SELECT 1 FROM app.audit_logs l WHERE l.entity = 'shares'
            AND l.action = 'dispatch.offer_created' AND l.entity_id = s.id) AS is_pilot
        FROM app.shares s WHERE s.booking_id = b.id AND s.status IN ('offered','accepted')
      ) active ON true
      LEFT JOIN LATERAL (
        SELECT s.id FROM app.shares s WHERE s.booking_id = b.id AND s.to_driver_id IS NOT NULL
          AND EXISTS (SELECT 1 FROM app.audit_logs l WHERE l.entity = 'shares'
            AND l.action = 'dispatch.offer_created' AND l.entity_id = s.id)
        ORDER BY s.offered_at DESC, s.id LIMIT 1
      ) history ON true
      WHERE b.channel IN ('page','qr') AND b.status = 'confirmed'
        AND b.pickup_at > observed_at AND b.pickup_at <= observed_at + interval '168 hours'
        AND (b.assigned_driver_id IS NULL OR (b.assigned_driver_id = b.owner_driver_id AND history.id IS NOT NULL))
        AND active.status IS DISTINCT FROM 'accepted'::app.share_status
    ), totals AS (
      SELECT jsonb_build_object('toutes',count(*),
        'attente',count(*) FILTER (WHERE status='attente'),
        'action',count(*) FILTER (WHERE status<>'attente')) AS counts FROM queue
    ), selected AS (
      SELECT * FROM queue WHERE p_view='toutes'
        OR (p_view='attente' AND status='attente') OR (p_view='action' AND status<>'attente')
      ORDER BY pickup_at,id LIMIT 50 OFFSET (p_page - 1) * 50
    ), items AS (
      SELECT jsonb_agg(jsonb_build_object('reference',reference,'pickup_at',pickup_at,'urgent',urgent,
        'expires_at',expires_at,'status',status,'network_requested',network_requested) ORDER BY pickup_at,id) AS value FROM selected
    )
    SELECT jsonb_build_object('counts',totals.counts,'items',coalesce(items.value,'[]'::jsonb)) FROM totals CROSS JOIN items
  );
END $$;

REVOKE ALL ON FUNCTION app.public_booking_request(jsonb) FROM PUBLIC,app_user;
COMMIT;
