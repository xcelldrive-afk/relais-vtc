-- Lecture administrative complète, sans modifier la demande ou le devis.
-- Ancienne fonction conservée pour compatibilité pendant le déploiement.
BEGIN;
CREATE FUNCTION app.admin_business_ops_queue_page(p_view text,p_search text,p_page integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE local_now timestamp := now() AT TIME ZONE 'Europe/Paris';
        needle text := lower(btrim(p_search));
BEGIN
  IF NOT app.is_admin() THEN RAISE EXCEPTION 'Réservé à XCELL' USING ERRCODE='42501'; END IF;
  IF p_view IS NULL OR p_view NOT IN ('all','action','waiting','history')
     OR needle IS NULL OR char_length(needle)>80 OR p_page IS NULL OR p_page<1 OR p_page>1000000 THEN
    RAISE EXCEPTION 'Paramètres de recherche invalides' USING ERRCODE='22023';
  END IF;
  RETURN (
    WITH matched AS (
      SELECT d.id,d.org_id,o.name company,c.code center,d.pickup,d.dropoff,d.pickup_at_paris,d.passengers,
        d.traveller_name,d.ops_seen_at,
        q.amount_cents,q.expires_at_paris,q.version,q.published_at,r.response,
        b.id booking_id,b.reference,b.status booking_status,
        CASE
          WHEN b.id IS NOT NULL THEN CASE WHEN b.status IN ('completed','cancelled','no_show') THEN 'history' ELSE 'waiting' END
          WHEN d.pickup_at_paris <= local_now OR r.response='decline' THEN 'history'
          WHEN q.published_at IS NULL OR r.response='proceed' THEN 'action'
          WHEN q.expires_at_paris <= local_now THEN 'history'
          ELSE 'waiting'
        END AS queue_group
      FROM app.business_ride_drafts d
      JOIN app.business_orgs o ON o.id=d.org_id
      JOIN app.business_cost_centers c ON c.org_id=d.org_id AND c.id=d.center_id
      LEFT JOIN app.business_quote_drafts q ON q.org_id=d.org_id AND q.ride_id=d.id
      LEFT JOIN app.business_quote_responses r ON r.org_id=d.org_id AND r.ride_id=d.id
      LEFT JOIN app.business_bookings l ON l.org_id=d.org_id AND l.ride_id=d.id
      LEFT JOIN app.bookings b ON b.id=l.booking_id
      WHERE d.ops_sent_at IS NOT NULL
        AND (needle='' OR strpos(lower(o.name),needle)>0 OR strpos(lower(c.code),needle)>0
          OR strpos(lower(d.pickup),needle)>0 OR strpos(lower(d.dropoff),needle)>0
          OR strpos(lower(coalesce(b.reference,'')),needle)>0)
    ), totals AS (
      SELECT count(*) n_all,
        count(*) FILTER(WHERE queue_group='action') n_action,
        count(*) FILTER(WHERE queue_group='waiting') n_waiting,
        count(*) FILTER(WHERE queue_group='history') n_history,
        count(*) FILTER(WHERE p_view='all' OR queue_group=p_view) n_selected
      FROM matched
    ), meta AS (
      SELECT *,least(p_page::bigint,greatest(1,(n_selected+49)/50)) AS page FROM totals
    ), ordered AS (
      SELECT *,CASE queue_group WHEN 'action' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END AS priority,
        CASE WHEN queue_group='action' THEN pickup_at_paris
             WHEN queue_group='waiting' THEN CASE WHEN booking_id IS NOT NULL THEN pickup_at_paris ELSE expires_at_paris END END AS due_at,
        CASE WHEN queue_group='history' THEN pickup_at_paris END AS history_at
      FROM matched WHERE p_view='all' OR queue_group=p_view
    ), page_rows AS (
      SELECT * FROM ordered
      ORDER BY priority,due_at ASC NULLS LAST,history_at DESC NULLS LAST,org_id,id
      LIMIT 50 OFFSET (SELECT (page-1)*50 FROM meta)
    )
    SELECT jsonb_build_object(
      'counts',jsonb_build_object('all',n_all,'action',n_action,'waiting',n_waiting,'history',n_history),
      'page',page,
      'rows',coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id',d.id,'org',d.org_id,'company',d.company,'center',d.center,'pickup',d.pickup,'dropoff',d.dropoff,
        'date',to_char(d.pickup_at_paris,'YYYY-MM-DD"T"HH24:MI'),'passengers',d.passengers,'traveller',d.traveller_name,
        'past',d.pickup_at_paris<=local_now,'seen',d.ops_seen_at IS NOT NULL,'group',d.queue_group,
        'quote',CASE WHEN d.version IS NOT NULL THEN jsonb_build_object('amount',d.amount_cents,
          'expires',to_char(d.expires_at_paris,'YYYY-MM-DD"T"HH24:MI'),'version',d.version,'published',d.published_at IS NOT NULL,'response',d.response) END,
        'booking',CASE WHEN d.booking_id IS NOT NULL THEN jsonb_build_object('id',d.booking_id,'reference',d.reference,'status',d.booking_status) END
      ) ORDER BY d.priority,d.due_at ASC NULLS LAST,d.history_at DESC NULLS LAST,d.org_id,d.id) FROM page_rows d),'[]'::jsonb)
    ) FROM meta
  );
END $$;
REVOKE ALL ON FUNCTION app.admin_business_ops_queue_page(text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_business_ops_queue_page(text,text,integer) TO app_user;
COMMIT;
