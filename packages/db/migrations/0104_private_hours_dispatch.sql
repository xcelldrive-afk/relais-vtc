-- Rendez-vous privés (0101) dans l'envoi des courses et les créneaux de flotte.
-- Seulement pour le chauffeur qui a choisi de refuser les demandes à ces heures. Les autres restent proposés et sont avertis avant d'accepter.
-- L'administrateur lit « occupé », sans heure ni motif.
BEGIN;

CREATE FUNCTION app.private_hours_closed(p_driver uuid, p_from timestamptz, p_to timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.calendar_busy b JOIN app.calendar_imports i ON i.driver_id = b.driver_id AND i.block_online
    WHERE b.driver_id = p_driver AND b.starts_at < p_to AND b.ends_at > p_from)
$$;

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
        WHEN app.private_hours_closed(d.id, pickup, until_at) THEN 'occupe'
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

-- Même réponse qu'avant pour le destinataire d'un créneau de flotte : un conflit, sans détail.
CREATE OR REPLACE FUNCTION app.fleet_use_agenda_conflict(p_driver uuid,p_start timestamptz,p_end timestamptz) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM app.unavailabilities WHERE driver_id=p_driver AND starts_at<p_end AND ends_at>p_start)
 OR EXISTS(SELECT 1 FROM app.bookings b LEFT JOIN app.price_versions pv ON pv.id=b.price_version_id
 WHERE (b.assigned_driver_id=p_driver OR (b.assigned_driver_id IS NULL AND b.owner_driver_id=p_driver)) AND b.status IN ('confirmed','accepted','en_route','arrived','on_board')
 AND b.pickup_at<p_end AND b.pickup_at+(COALESCE(NULLIF(pv.duration_s,0),2700)::bigint+900)*interval '1 second'>p_start)
 OR app.private_hours_closed(p_driver,p_start,p_end)
$$;

REVOKE ALL ON FUNCTION app.private_hours_closed(uuid, timestamptz, timestamptz), app.fleet_use_agenda_conflict(uuid, timestamptz, timestamptz) FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.admin_dispatch_agenda(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_dispatch_agenda(text) TO app_user;

COMMIT;
