-- Supervision en lecture seule : aucune attribution ou clôture automatique.
BEGIN;
CREATE FUNCTION app.admin_dispatch_watchlist(p_view text DEFAULT 'all', p_page int DEFAULT 1)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE observed_at timestamptz := statement_timestamp();
BEGIN
 IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
 IF p_view IS NULL OR p_view NOT IN ('all','assignment_check','offer_check','past_unassigned','progress_check')
    OR p_page IS NULL OR p_page NOT BETWEEN 1 AND 9999 THEN
   RAISE EXCEPTION 'Vue invalide' USING ERRCODE='22023';
 END IF;
 RETURN (
  WITH candidates AS (
    SELECT b.id,b.reference,b.pickup_at,b.status AS booking_status,b.assigned_driver_id,b.owner_driver_id,
      EXISTS(SELECT 1 FROM app.booking_network_preferences n WHERE n.booking_id=b.id) AS network_requested,
      s.status AS offer_status,s.accepted_by,s.expires_at
    FROM app.bookings b
    LEFT JOIN app.shares s ON s.booking_id=b.id AND s.status IN ('offered','accepted')
    WHERE b.channel IN ('page','qr') AND b.status IN ('confirmed','accepted','en_route','arrived','on_board')
      AND b.pickup_at >= observed_at - interval '168 hours'
      AND b.pickup_at <= observed_at + interval '168 hours'
      AND NOT EXISTS(SELECT 1 FROM app.network_quote_replacements x WHERE x.original_booking_id=b.id)
  ), classified AS (
    SELECT *,CASE
      WHEN (offer_status='accepted' AND (accepted_by IS NULL OR assigned_driver_id IS DISTINCT FROM accepted_by OR booking_status='confirmed'))
         OR (booking_status IN ('accepted','en_route','arrived','on_board') AND
             (assigned_driver_id IS NULL OR (network_requested AND assigned_driver_id=owner_driver_id)))
        THEN 'assignment_check'
      WHEN offer_status='offered' AND (pickup_at <= observed_at OR booking_status<>'confirmed'
             OR (assigned_driver_id IS NOT NULL AND assigned_driver_id<>owner_driver_id)) THEN 'offer_check'
      WHEN booking_status='confirmed' AND pickup_at <= observed_at AND
             (assigned_driver_id IS NULL OR (network_requested AND assigned_driver_id=owner_driver_id)) THEN 'past_unassigned'
      WHEN booking_status IN ('accepted','en_route') AND pickup_at <= observed_at THEN 'progress_check'
    END AS status FROM candidates
  ), watch AS MATERIALIZED (
    SELECT *,CASE status WHEN 'assignment_check' THEN 1 WHEN 'offer_check' THEN 2 WHEN 'past_unassigned' THEN 3 ELSE 4 END AS priority
    FROM classified WHERE status IS NOT NULL
  ), totals AS (
    SELECT jsonb_build_object('all',count(*),
      'assignment_check',count(*) FILTER(WHERE status='assignment_check'),
      'offer_check',count(*) FILTER(WHERE status='offer_check'),
      'past_unassigned',count(*) FILTER(WHERE status='past_unassigned'),
      'progress_check',count(*) FILTER(WHERE status='progress_check')) AS value FROM watch
  ), selected AS (
    SELECT * FROM watch WHERE p_view='all' OR status=p_view
    ORDER BY priority,pickup_at,id LIMIT 30 OFFSET (p_page-1)*30
  ), items AS (
    SELECT coalesce(jsonb_agg(jsonb_build_object('reference',reference,'pickup_at',pickup_at,
      'status',status,'booking_status',booking_status,'network_requested',network_requested,
      'expires_at',CASE WHEN offer_status='offered' THEN expires_at END) ORDER BY priority,pickup_at,id),'[]'::jsonb) AS value
    FROM selected
  )
  SELECT jsonb_build_object('counts',totals.value,'items',items.value,'observed_at',observed_at) FROM totals CROSS JOIN items
 );
END $$;
REVOKE ALL ON FUNCTION app.admin_dispatch_watchlist(text,int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_dispatch_watchlist(text,int) TO app_user;
COMMIT;
