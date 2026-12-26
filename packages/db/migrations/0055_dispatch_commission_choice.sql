-- La centrale ne peut proposer une course web qu'après le choix explicite de son détenteur.
BEGIN;
CREATE TABLE app.booking_dispatch_commission_choices(
  booking_id uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  commission_bp integer NOT NULL CHECK(commission_bp=0 OR commission_bp BETWEEN 500 AND 2000),
  chosen_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE app.booking_dispatch_commission_choices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.booking_dispatch_commission_choices FROM PUBLIC,app_user;

CREATE FUNCTION app.booking_commission_choice(p_booking uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
  SELECT jsonb_build_object('commission_bp',c.commission_bp,'locked',
    b.status NOT IN ('draft','quoted','confirmed') OR b.pickup_at<=now() OR
    NOT app.is_verified_driver(b.owner_driver_id) OR
    (b.assigned_driver_id IS NOT NULL AND b.assigned_driver_id<>b.owner_driver_id) OR
    EXISTS(SELECT 1 FROM app.shares s WHERE s.booking_id=b.id AND s.status IN ('offered','accepted')))
  FROM app.bookings b LEFT JOIN app.booking_dispatch_commission_choices c ON c.booking_id=b.id
  WHERE b.id=p_booking AND b.owner_driver_id=app.current_user_id() AND b.channel IN ('page','qr')
$$;

CREATE FUNCTION app.set_booking_commission_choice(p_booking uuid,p_commission int)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings;
BEGIN
  IF p_commission IS NULL OR (p_commission<>0 AND p_commission NOT BETWEEN 500 AND 2000) THEN
    RAISE EXCEPTION 'Commission invalide' USING ERRCODE='22023';
  END IF;
  SELECT * INTO b FROM app.bookings WHERE id=p_booking AND owner_driver_id=app.current_user_id() AND channel IN ('page','qr') FOR UPDATE;
  IF NOT FOUND OR NOT app.is_verified_driver(app.current_user_id()) THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
  IF b.status NOT IN ('draft','quoted','confirmed') OR b.pickup_at<=now() OR
     (b.assigned_driver_id IS NOT NULL AND b.assigned_driver_id<>b.owner_driver_id) OR
     EXISTS(SELECT 1 FROM app.shares s WHERE s.booking_id=b.id AND s.status IN ('offered','accepted')) THEN RETURN 'locked'; END IF;
  INSERT INTO app.booking_dispatch_commission_choices(booking_id,commission_bp) VALUES(b.id,p_commission)
  ON CONFLICT(booking_id) DO UPDATE SET commission_bp=excluded.commission_bp,chosen_at=now();
  INSERT INTO app.audit_logs(actor_id,action,entity,entity_id,data)
    VALUES(app.current_user_id(),'dispatch.commission_chosen','bookings',b.id,jsonb_build_object('commission_bp',p_commission));
  RETURN 'saved';
END $$;
REVOKE ALL ON FUNCTION app.booking_commission_choice(uuid),app.set_booking_commission_choice(uuid,int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.booking_commission_choice(uuid),app.set_booking_commission_choice(uuid,int) TO app_user;

CREATE OR REPLACE FUNCTION app.admin_dispatch_agenda(p_reference text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  pickup timestamptz;
  pickup_geo public.geography;
  until_at timestamptz;
  route_s integer;
  vehicle_category app.vehicle_cat;
  requested_seats smallint;
  requested_luggage smallint;
  ride_day date;
  booking_key uuid;
  owner_id uuid;
  course_status app.booking_status;
  offer_state text;
  owner_commission integer;
  net bigint;
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' THEN
    RETURN NULL;
  END IF;

  SELECT b.pickup_at, pv.duration_s, b.vehicle_category, b.passengers, b.luggage, b.pickup_point, b.id, b.owner_driver_id, b.status
    INTO pickup, route_s, vehicle_category, requested_seats, requested_luggage, pickup_geo, booking_key, owner_id, course_status
  FROM app.bookings b
  LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  WHERE b.reference = p_reference AND b.channel IN ('page','qr') AND b.status IN ('draft','quoted','confirmed')
    AND b.pickup_at >= now() AND b.pickup_at < ((((now() AT TIME ZONE 'Europe/Paris')::date + 31)::timestamp) AT TIME ZONE 'Europe/Paris');
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  IF course_status <> 'confirmed' THEN
    offer_state := 'pending_confirmation';
  ELSIF EXISTS (SELECT 1 FROM app.shares s WHERE s.booking_id = booking_key AND s.status IN ('offered','accepted')) THEN
    offer_state := 'already_offered';
  ELSIF NOT EXISTS (SELECT 1 FROM app.booking_dispatch_commission_choices c WHERE c.booking_id=booking_key) THEN
    offer_state := 'pending_commission';
  ELSE
    SELECT c.commission_bp, (app.compute_split(pv.total_cents, 500, c.commission_bp)).driver_cents
      INTO owner_commission, net
    FROM app.bookings b JOIN app.drivers d ON d.id = b.owner_driver_id JOIN app.price_versions pv ON pv.id = b.price_version_id
    JOIN app.booking_dispatch_commission_choices c ON c.booking_id=b.id
    WHERE b.id = booking_key AND d.status = 'verified' AND b.source <> 'share'
      AND (b.assigned_driver_id IS NULL OR b.assigned_driver_id = b.owner_driver_id)
      AND b.pickup_at > now() + interval '1 hour';
    offer_state := CASE WHEN net > 0 THEN 'ready' ELSE 'unavailable' END;
  END IF;
  -- Règles partagées avec le contrôle chauffeur : 45 min si inconnue, 15 min de battement.
  until_at := pickup + (COALESCE(NULLIF(route_s, 0), 2700)::bigint + 900) * interval '1 second';

  ride_day := ((until_at - interval '15 minutes') AT TIME ZONE 'Europe/Paris')::date;

  RETURN (
    WITH shortlist AS MATERIALIZED (
      SELECT d.id, d.company_name
      FROM app.drivers d
      WHERE d.status = 'verified'
      ORDER BY d.company_name, d.id
      LIMIT 151
    ), matched_zones AS MATERIALIZED (
      -- Centres de référence indicatifs ; le rayon est une règle produit, pas une limite de commune.
      SELECT hub.code FROM (VALUES
        ('nantes', -1.5536, 47.2184), ('brest', -4.4861, 48.3904), ('tours', 0.6951, 47.3943)
      ) hub(code, lon, lat)
      WHERE pickup_geo IS NOT NULL AND public.ST_DWithin(pickup_geo,
        public.ST_SetSRID(public.ST_MakePoint(hub.lon::float8, hub.lat::float8),4326)::public.geography, 20000)
    ), assessed AS (
      SELECT d.id, d.company_name, CASE
        WHEN EXISTS (
          SELECT 1 FROM app.unavailabilities u
          WHERE u.driver_id = d.id AND u.starts_at < until_at AND u.ends_at > pickup
        ) THEN 'absence'
        WHEN EXISTS (
          SELECT 1 FROM app.bookings b
          LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
          WHERE (b.assigned_driver_id = d.id OR (b.assigned_driver_id IS NULL AND b.owner_driver_id = d.id))
            AND b.status IN ('confirmed','accepted','en_route','arrived','on_board')
            AND b.pickup_at < until_at
            AND b.pickup_at + (COALESCE(NULLIF(pv.duration_s, 0), 2700)::bigint + 900) * interval '1 second' > pickup
        ) THEN 'course'
        ELSE 'libre'
      END AS agenda,
      capacity.has_vehicle,
      CASE
        WHEN NOT capacity.has_vehicle THEN 'sans-vehicule'
        WHEN requested_luggage = 0 OR capacity.has_luggage THEN 'compatible'
        WHEN capacity.has_unknown THEN 'inconnue'
        ELSE 'insuffisante'
      END AS luggage_match,
      CASE
        WHEN EXISTS (SELECT 1 FROM app.driver_dispatch_windows w
          WHERE w.driver_id = d.id AND w.starts_at <= pickup AND w.ends_at >= until_at) THEN 'couverte'
        WHEN EXISTS (SELECT 1 FROM app.driver_dispatch_windows w
          WHERE w.driver_id = d.id AND w.starts_at < until_at AND w.ends_at > pickup) THEN 'partielle'
        ELSE 'non-declaree'
      END AS availability,
      NOT EXISTS (
        SELECT 1 FROM app.booking_options o WHERE o.booking_id = booking_key AND NOT EXISTS (
          SELECT 1 FROM app.driver_options opt WHERE opt.driver_id = d.id AND opt.kind = o.kind AND opt.available
        )
      ) AS has_options,
      NOT EXISTS (
        SELECT 1
        FROM unnest(ARRAY['carte_vtc','permis','registre_vtc','assurance_rc']::app.driver_doc_kind[]) AS required(kind)
        WHERE NOT EXISTS (
          SELECT 1 FROM app.driver_documents doc
          WHERE doc.driver_id = d.id AND doc.kind = required.kind AND doc.status = 'approved'
            AND (doc.expires_on >= ride_day OR (doc.expires_on IS NULL AND required.kind IN ('permis','registre_vtc')))
        )
      ) AS has_documents,
      CASE
        WHEN pickup_geo IS NULL OR coalesce(cardinality(declared.zones),0) = 0 THEN 'inconnue'
        WHEN declared.zones && ARRAY(SELECT code FROM matched_zones) THEN 'couverte'
        ELSE 'hors-zone'
      END AS pickup_zone
      FROM (SELECT * FROM shortlist ORDER BY company_name, id LIMIT 150) d
      LEFT JOIN app.driver_pickup_zones declared ON declared.driver_id = d.id
      CROSS JOIN LATERAL (
        SELECT count(*) > 0 AS has_vehicle, coalesce(bool_or(v.luggage_capacity >= requested_luggage), false) AS has_luggage,
          coalesce(bool_or(v.luggage_capacity IS NULL), false) AS has_unknown
        FROM app.vehicles v
        WHERE v.driver_id = d.id AND v.is_active AND v.category = vehicle_category AND v.seats >= requested_seats
      ) capacity
    )
    SELECT jsonb_build_object(
      'pickup_at', pickup, 'duration_minutes', ceil(COALESCE(NULLIF(route_s, 0), 2700) / 60.0),
      'estimated', COALESCE(route_s, 0) = 0, 'limited', (SELECT count(*) > 150 FROM shortlist),
      'pickup_check', CASE WHEN pickup_geo IS NULL THEN 'non-localisee' ELSE 'localisee' END,
      'requirements', jsonb_build_object('category', vehicle_category, 'passengers', requested_seats, 'luggage', requested_luggage),
      'offer', jsonb_strip_nulls(jsonb_build_object('state', offer_state,
        'commission_bp', owner_commission, 'net_cents', net)),
      'items', COALESCE(jsonb_agg(jsonb_build_object('company', company_name, 'agenda', agenda,
        'vehicle', has_vehicle, 'documents', has_documents, 'pickup_zone', pickup_zone, 'luggage_match', luggage_match, 'availability', availability, 'options_match', has_options)
          || CASE WHEN offer_state = 'ready' AND id <> owner_id AND agenda = 'libre' AND has_vehicle AND has_documents
               AND pickup_zone = 'couverte' AND luggage_match = 'compatible' AND availability = 'couverte' AND has_options
             THEN jsonb_build_object('offer_target', id) ELSE '{}'::jsonb END
        ORDER BY (agenda = 'libre' AND has_vehicle AND has_documents AND pickup_zone = 'couverte' AND luggage_match = 'compatible' AND availability = 'couverte' AND has_options) DESC,
          (agenda = 'libre' AND has_vehicle AND has_documents AND pickup_zone = 'couverte' AND luggage_match = 'compatible') DESC,
          (agenda = 'libre' AND has_vehicle AND has_documents AND pickup_zone = 'couverte') DESC,
          (agenda = 'libre' AND has_vehicle AND has_documents) DESC, (agenda <> 'libre'), company_name, id), '[]'::jsonb)
    ) FROM assessed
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
        'expires_at',expires_at,'status',status) ORDER BY pickup_at,id) AS value FROM selected
    )
    SELECT jsonb_build_object('counts',totals.counts,'items',coalesce(items.value,'[]'::jsonb)) FROM totals CROSS JOIN items
  );
END $$;

COMMIT;
