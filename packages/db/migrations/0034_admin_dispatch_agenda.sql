-- Contrôle d'un seul créneau de demande web, sans données client, offre ni affectation.
BEGIN;

CREATE OR REPLACE FUNCTION app.admin_dispatch_agenda(p_reference text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  pickup timestamptz;
  until_at timestamptz;
  route_s integer;
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  IF p_reference IS NULL OR p_reference !~ '^RV-[0-9]{4}-[0-9]{6}$' THEN
    RETURN NULL;
  END IF;

  SELECT b.pickup_at, pv.duration_s INTO pickup, route_s
  FROM app.bookings b
  LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
  WHERE b.reference = p_reference AND b.channel IN ('page','qr') AND b.status IN ('draft','quoted')
    AND b.pickup_at >= now() AND b.pickup_at < ((((now() AT TIME ZONE 'Europe/Paris')::date + 31)::timestamp) AT TIME ZONE 'Europe/Paris');
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  -- Règles partagées avec le contrôle chauffeur : 45 min si inconnue, 15 min de battement.
  until_at := pickup + (COALESCE(NULLIF(route_s, 0), 2700)::bigint + 900) * interval '1 second';

  RETURN (
    WITH shortlist AS MATERIALIZED (
      SELECT d.id, d.company_name
      FROM app.drivers d
      WHERE d.status = 'verified'
      ORDER BY d.company_name, d.id
      LIMIT 151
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
      END AS agenda
      FROM (SELECT * FROM shortlist ORDER BY company_name, id LIMIT 150) d
    )
    SELECT jsonb_build_object(
      'pickup_at', pickup, 'duration_minutes', ceil(COALESCE(NULLIF(route_s, 0), 2700) / 60.0),
      'estimated', COALESCE(route_s, 0) = 0, 'limited', (SELECT count(*) > 150 FROM shortlist),
      'items', COALESCE(jsonb_agg(jsonb_build_object('company', company_name, 'agenda', agenda)
        ORDER BY (agenda <> 'libre'), company_name, id), '[]'::jsonb)
    ) FROM assessed
  );
END $$;

REVOKE ALL ON FUNCTION app.admin_dispatch_agenda(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_dispatch_agenda(text) TO app_user;
COMMIT;
