-- Créneaux de disponibilité, lecture et écriture par le chauffeur ; un simple indicateur pour l’admin.
BEGIN;
CREATE TABLE IF NOT EXISTS app.driver_dispatch_windows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  CHECK (ends_at > starts_at AND ends_at - starts_at <= interval '24 hours'),
  UNIQUE (driver_id, starts_at, ends_at)
);
ALTER TABLE app.driver_dispatch_windows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS own ON app.driver_dispatch_windows;
CREATE POLICY own ON app.driver_dispatch_windows TO app_user
  USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
GRANT SELECT, INSERT, DELETE ON app.driver_dispatch_windows TO app_user;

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
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' THEN
    RETURN NULL;
  END IF;

  SELECT b.pickup_at, pv.duration_s, b.vehicle_category, b.passengers, b.luggage, b.pickup_point
    INTO pickup, route_s, vehicle_category, requested_seats, requested_luggage, pickup_geo
  FROM app.bookings b
  LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  WHERE b.reference = p_reference AND b.channel IN ('page','qr') AND b.status IN ('draft','quoted')
    AND b.pickup_at >= now() AND b.pickup_at < ((((now() AT TIME ZONE 'Europe/Paris')::date + 31)::timestamp) AT TIME ZONE 'Europe/Paris');
  IF NOT FOUND THEN
    RETURN NULL;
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
      'items', COALESCE(jsonb_agg(jsonb_build_object('company', company_name, 'agenda', agenda,
        'vehicle', has_vehicle, 'documents', has_documents, 'pickup_zone', pickup_zone, 'luggage_match', luggage_match, 'availability', availability)
        ORDER BY (agenda = 'libre' AND has_vehicle AND has_documents AND pickup_zone = 'couverte' AND luggage_match = 'compatible' AND availability = 'couverte') DESC,
          (agenda = 'libre' AND has_vehicle AND has_documents AND pickup_zone = 'couverte' AND luggage_match = 'compatible') DESC,
          (agenda = 'libre' AND has_vehicle AND has_documents AND pickup_zone = 'couverte') DESC,
          (agenda = 'libre' AND has_vehicle AND has_documents) DESC, (agenda <> 'libre'), company_name, id), '[]'::jsonb)
    ) FROM assessed
  );
END $$;

REVOKE ALL ON FUNCTION app.admin_dispatch_agenda(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_dispatch_agenda(text) TO app_user;
COMMIT;
