-- Suivi en lecture seule des réservations du parcours web passager.
BEGIN;

CREATE INDEX IF NOT EXISTS bookings_public_pickup_idx
  ON app.bookings (pickup_at) WHERE channel IN ('page','qr');

CREATE OR REPLACE FUNCTION app.admin_public_reservations(p_view text DEFAULT 'attente', p_page int DEFAULT 1)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  day_paris date := (now() AT TIME ZONE 'Europe/Paris')::date;
  start_at timestamptz := ((day_paris - 7)::timestamp AT TIME ZONE 'Europe/Paris');
  end_at timestamptz := ((day_paris + 31)::timestamp AT TIME ZONE 'Europe/Paris');
BEGIN
  IF NOT app.is_admin() THEN
    RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE = '42501';
  END IF;
  IF p_view IS NULL OR p_view NOT IN ('attente','confirmees','en-cours','cloturees')
     OR p_page IS NULL OR p_page NOT BETWEEN 1 AND 9999 THEN
    RAISE EXCEPTION 'Filtre ou page non valide' USING ERRCODE = '22023';
  END IF;

  RETURN (
    WITH web AS MATERIALIZED (
      SELECT b.id, b.reference, b.pickup_at, b.status, b.owner_driver_id, b.assigned_driver_id,
        CASE
          WHEN b.status IN ('draft','quoted') THEN 'attente'
          WHEN b.status IN ('confirmed','accepted') THEN 'confirmees'
          WHEN b.status IN ('en_route','arrived','on_board') THEN 'en-cours'
          ELSE 'cloturees'
        END AS phase
      FROM app.bookings b
      WHERE b.channel IN ('page','qr') AND b.pickup_at >= start_at AND b.pickup_at < end_at
    ), totals AS (
      SELECT jsonb_build_object(
        'attente', count(*) FILTER (WHERE phase = 'attente'),
        'confirmees', count(*) FILTER (WHERE phase = 'confirmees'),
        'en-cours', count(*) FILTER (WHERE phase = 'en-cours'),
        'cloturees', count(*) FILTER (WHERE phase = 'cloturees')
      ) AS value FROM web
    ), selected AS (
      SELECT w.id, w.reference, w.pickup_at, w.status,
        owner.company_name AS owner, carrier.company_name AS carrier
      FROM web w
      JOIN app.drivers owner ON owner.id = w.owner_driver_id
      LEFT JOIN app.drivers carrier ON carrier.id = w.assigned_driver_id
      WHERE w.phase = p_view
      ORDER BY CASE WHEN p_view = 'cloturees' THEN w.pickup_at END DESC,
               w.pickup_at ASC, w.id ASC
      LIMIT 50 OFFSET (p_page - 1) * 50
    ), items AS (
      SELECT jsonb_agg(
        jsonb_build_object('reference', s.reference, 'pickup_at', s.pickup_at, 'status', s.status,
                           'owner', s.owner, 'carrier', s.carrier)
        ORDER BY CASE WHEN p_view = 'cloturees' THEN s.pickup_at END DESC, s.pickup_at ASC, s.id ASC
      ) AS value
      FROM selected s
    )
    SELECT jsonb_build_object('counts', totals.value, 'items', coalesce(items.value, '[]'::jsonb))
    FROM totals CROSS JOIN items
  );
END $$;

REVOKE ALL ON FUNCTION app.admin_public_reservations(text, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_public_reservations(text, int) TO app_user;

COMMIT;
