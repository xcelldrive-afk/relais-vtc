-- Relevé mensuel d'un client pour le chauffeur qui le facture : ses courses faites, leur facture et leur règlement. Lecture seule.
-- Ce n'est pas une facture : chaque course a déjà la sienne.
BEGIN;
CREATE FUNCTION app.my_client_statement(p_client uuid, p_month date)
RETURNS TABLE (booking_id uuid, reference text, status text, pickup_at timestamptz, pickup_address text, dropoff_address text, passenger text,
               due_cents bigint, left_cents bigint, invoice_number text, noted boolean, method text, paid_on date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.id, b.reference, b.status::text, b.pickup_at, b.pickup_address, b.dropoff_address, p.full_name,
         COALESCE(app.booking_due_cents(b.id), 0), CASE WHEN r.paid_on IS NULL THEN app.ride_left_to_pay(b) ELSE 0 END,
         (SELECT x.number FROM app.documents x WHERE x.id = app.client_invoice_id(b)), r.booking_id IS NOT NULL, r.method, r.paid_on
  FROM app.bookings b
  JOIN app.clients c ON c.id = b.client_id AND c.owner_driver_id = app.current_user_id()
  LEFT JOIN app.booking_passengers p ON p.booking_id = b.id
  LEFT JOIN app.ride_payments r ON r.booking_id = b.id
  WHERE b.client_id = p_client AND b.owner_driver_id = app.current_user_id() AND b.source IN ('own', 'public') AND b.status IN ('completed', 'no_show')
    AND b.pickup_at >= (date_trunc('month', p_month::timestamp) AT TIME ZONE 'Europe/Paris')
    AND b.pickup_at < ((date_trunc('month', p_month::timestamp) + interval '1 month') AT TIME ZONE 'Europe/Paris')
  ORDER BY b.pickup_at, b.reference LIMIT 1000
$$;
REVOKE ALL ON FUNCTION app.my_client_statement(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_client_statement(uuid, date) TO app_user;
COMMIT;
