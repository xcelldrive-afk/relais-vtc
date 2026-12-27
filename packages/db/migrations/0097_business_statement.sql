-- Comptes entreprises : relevé mensuel des courses faites, par centre de coûts. Lecture seule, recalculé à partir des réservations.
BEGIN;
-- Réservé aux référents : les montants ne sont jamais montrés aux réservants. Une absence facturée compte pour ce qui reste dû.
CREATE FUNCTION app.business_month_statement(p_org uuid, p_month date)
RETURNS TABLE (reference text, status text, pickup_at timestamptz, pickup_address text, dropoff_address text, traveller text,
               center_code text, center_label text, due_cents bigint, invoice_number text, tracking_token text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.reference, b.status::text, b.pickup_at, b.pickup_address, b.dropoff_address, p.full_name, c.code, c.label,
         COALESCE(app.booking_due_cents(b.id), 0),
         (SELECT x.number FROM app.documents x WHERE x.id = app.client_invoice_id(b)), b.tracking_token
  FROM app.business_bookings l
  JOIN app.business_members m ON m.org_id = l.org_id AND m.user_id = app.current_user_id() AND m.role = 'manager'
  JOIN app.business_ride_drafts d ON d.org_id = l.org_id AND d.id = l.ride_id
  JOIN app.business_cost_centers c ON c.org_id = d.org_id AND c.id = d.center_id
  JOIN app.bookings b ON b.id = l.booking_id
  LEFT JOIN app.booking_passengers p ON p.booking_id = b.id
  WHERE l.org_id = p_org AND b.status IN ('completed', 'no_show')
    AND b.pickup_at >= (date_trunc('month', p_month::timestamp) AT TIME ZONE 'Europe/Paris')
    AND b.pickup_at < ((date_trunc('month', p_month::timestamp) + interval '1 month') AT TIME ZONE 'Europe/Paris')
  ORDER BY b.pickup_at, b.reference LIMIT 2000
$$;
REVOKE ALL ON FUNCTION app.business_month_statement(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.business_month_statement(uuid, date) TO app_user;
COMMIT;
