-- Tableau de rapprochement TEST, lecture seule. Pas de coordonnées, ID Stripe, token ou empreinte.
BEGIN;
CREATE FUNCTION app.admin_pilot_payments(p_view text,p_page int,p_ref text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
 IF app.is_admin() IS NOT TRUE THEN RAISE EXCEPTION 'Accès interdit' USING ERRCODE='42501'; END IF;
 IF p_view IS NULL OR p_view NOT IN ('all','waiting','attention','paid') OR p_page IS NULL OR p_page NOT BETWEEN 1 AND 9999
   OR (p_ref IS NOT NULL AND p_ref !~ '^RV-[0-9]{4}-[0-9]{6}$') THEN RAISE EXCEPTION 'Vue invalide' USING ERRCODE='22023'; END IF;
 RETURN (
  WITH candidates AS MATERIALIZED (
   SELECT b.id,b.reference,b.pickup_at,b.status::text AS booking_status,p.total_cents AS price_cents,
    app.pilot_required_payment_state(b) AS state,a.amount_cents AS current_attempt_cents
   FROM app.bookings b
   LEFT JOIN app.price_versions p ON p.id=b.price_version_id AND p.booking_id=b.id
   LEFT JOIN LATERAL app.pilot_checkout_current(b.id) a ON true
   WHERE a.id IS NOT NULL OR (b.status IN ('accepted','confirmed') AND b.source IN ('own','public')
    AND b.channel IN ('page','qr') AND b.partner_id IS NULL
    AND EXISTS(SELECT 1 FROM app.passenger_booking_accounts pa WHERE pa.booking_id=b.id))
  ), scoped AS MATERIALIZED (
   SELECT *, CASE WHEN state='paid' THEN 'paid' WHEN state IN ('required','pending') THEN 'waiting' ELSE 'attention' END AS tab
   FROM candidates WHERE state<>'not_required'
  ), filtered AS MATERIALIZED (
   SELECT * FROM scoped WHERE (p_view='all' OR tab=p_view) AND (p_ref IS NULL OR reference=p_ref)
  ), paged AS (
   SELECT * FROM filtered ORDER BY (state='review_required') DESC,pickup_at DESC,reference ASC LIMIT 30 OFFSET (p_page-1)*30
  )
  SELECT jsonb_build_object(
   'policy_enabled',COALESCE((SELECT required FROM app.pilot_payment_policy WHERE singleton),false),
   'counts',(SELECT jsonb_build_object('all',count(*),'waiting',count(*) FILTER(WHERE tab='waiting'),
      'attention',count(*) FILTER(WHERE tab='attention'),'paid',count(*) FILTER(WHERE tab='paid')) FROM scoped),
   'validated_cents',(SELECT COALESCE(sum(current_attempt_cents) FILTER(WHERE state='paid'),0) FROM scoped),
   'matched',(SELECT count(*) FROM filtered),
   'items',COALESCE((SELECT jsonb_agg(jsonb_build_object('reference',p.reference,'pickup_at',p.pickup_at,'state',p.state,
    'booking_status',p.booking_status,'price_cents',p.price_cents,'attempts',
    COALESCE((SELECT jsonb_agg(jsonb_build_object('number',a.attempt_no,'state',a.state,
      'cents',a.amount_cents,'created_at',a.created_at,'expires_at',a.expires_at,'paid_at',a.paid_at,
      'local_expired',a.state='pending' AND a.expires_at<=now()) ORDER BY a.attempt_no)
       FROM app.pilot_checkout_attempts a WHERE a.booking_id=p.id),'[]'::jsonb))
     ORDER BY (p.state='review_required') DESC,p.pickup_at DESC,p.reference ASC) FROM paged p),'[]'::jsonb)
  )
 );
END $$;
REVOKE ALL ON FUNCTION app.admin_pilot_payments(text,int,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.admin_pilot_payments(text,int,text) TO app_user;
COMMIT;
