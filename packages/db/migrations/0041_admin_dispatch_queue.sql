-- File de suivi du pilote en lecture seule. Pas de coordonnées, de notification ni d'attribution.
BEGIN;

CREATE INDEX IF NOT EXISTS shares_targeted_booking_history_idx ON app.shares(booking_id, offered_at DESC, id)
  WHERE to_driver_id IS NOT NULL;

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

REVOKE ALL ON FUNCTION app.admin_dispatch_queue(text,int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_dispatch_queue(text,int) TO app_user;
COMMIT;
