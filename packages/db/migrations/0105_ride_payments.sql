-- Règlement d'une course par le client, noté par le chauffeur qui le facture : espèces, carte, virement… ou « pas encore ».
-- Pense-bête privé : aucune écriture au registre, aucun encaissement. Une course sans réponse n'est jamais présentée comme impayée.
BEGIN;

CREATE TABLE app.ride_payments (
  booking_id uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  driver_id  uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  method     text CHECK (method IN ('especes', 'carte', 'virement', 'cheque', 'autre')),
  paid_on    date,
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Les deux vides : le client doit encore régler.
  CHECK ((method IS NULL) = (paid_on IS NULL))
);
CREATE INDEX ON app.ride_payments (driver_id, paid_on);
ALTER TABLE app.ride_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.ride_payments FOR SELECT TO app_user USING (driver_id = app.current_user_id());
REVOKE ALL ON app.ride_payments FROM PUBLIC, app_user;
GRANT SELECT ON app.ride_payments TO app_user;

-- Reste dû au chauffeur : le montant de la facture, moins le prix déjà réglé en ligne. NULL : la question ne se pose pas (plateforme, assistance, course non finie).
CREATE FUNCTION app.ride_left_to_pay(b app.bookings) RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT CASE WHEN b.source IN ('own', 'public') AND b.status IN ('completed', 'no_show') THEN
    greatest(app.booking_due_cents(b.id) - CASE WHEN app.pilot_required_payment_state(b) = 'paid' THEN (SELECT pv.total_cents FROM app.price_versions pv WHERE pv.id = b.price_version_id) ELSE 0 END, 0) END
$$;

CREATE FUNCTION app.my_ride_payment(p_booking uuid) RETURNS TABLE (left_cents bigint, noted boolean, method text, paid_on date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.ride_left_to_pay(b), p.booking_id IS NOT NULL, p.method, p.paid_on
  FROM app.bookings b LEFT JOIN app.ride_payments p ON p.booking_id = b.id
  WHERE b.id = p_booking AND b.owner_driver_id = app.current_user_id() AND app.ride_left_to_pay(b) IS NOT NULL
$$;

-- p_method et p_on vides : « pas encore réglé ».
CREATE FUNCTION app.set_ride_payment(p_booking uuid, p_method text, p_on date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  b app.bookings;
  me uuid := app.current_user_id();
BEGIN
  SELECT * INTO b FROM app.bookings x WHERE x.id = p_booking AND x.owner_driver_id = me FOR UPDATE;
  IF NOT FOUND OR COALESCE(app.ride_left_to_pay(b), 0) = 0 THEN RAISE EXCEPTION 'Rien à régler sur cette course' USING ERRCODE = 'P0002'; END IF;
  IF (p_method IS NULL) <> (p_on IS NULL) OR p_on > (now() AT TIME ZONE 'Europe/Paris')::date OR p_on < (least(b.created_at, b.pickup_at) AT TIME ZONE 'Europe/Paris')::date
     OR p_method NOT IN ('especes', 'carte', 'virement', 'cheque', 'autre') THEN RAISE EXCEPTION 'Règlement à vérifier' USING ERRCODE = '22023'; END IF;
  INSERT INTO app.ride_payments (booking_id, driver_id, method, paid_on) VALUES (b.id, me, p_method, p_on)
  ON CONFLICT (booking_id) DO UPDATE SET driver_id = me, method = EXCLUDED.method, paid_on = EXCLUDED.paid_on, updated_at = now();
END $$;

-- À encaisser (toutes), à noter (60 derniers jours) et réglé ce mois-ci.
CREATE FUNCTION app.my_ride_payments() RETURNS TABLE (booking_id uuid, reference text, pickup_at timestamptz, client_name text, client_phone text, client_email text, tracking_token text,
  left_cents bigint, noted boolean, method text, paid_on date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.id, b.reference, b.pickup_at, c.full_name, c.phone, c.email, b.tracking_token, l.cents, p.booking_id IS NOT NULL, p.method, p.paid_on
  FROM app.bookings b LEFT JOIN app.ride_payments p ON p.booking_id = b.id LEFT JOIN app.clients c ON c.id = b.client_id
  CROSS JOIN LATERAL (SELECT app.ride_left_to_pay(b) AS cents) l
  WHERE b.owner_driver_id = app.current_user_id() AND b.source IN ('own', 'public') AND b.status IN ('completed', 'no_show')
    AND CASE WHEN p.booking_id IS NULL THEN b.pickup_at > now() - interval '60 days'
             WHEN p.paid_on IS NULL THEN true
             ELSE p.paid_on >= date_trunc('month', now() AT TIME ZONE 'Europe/Paris')::date END
    AND l.cents > 0
  ORDER BY (p.booking_id IS NOT NULL AND p.paid_on IS NULL) DESC, b.pickup_at LIMIT 300
$$;

REVOKE ALL ON FUNCTION app.ride_left_to_pay(app.bookings) FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.my_ride_payment(uuid), app.set_ride_payment(uuid, text, date), app.my_ride_payments() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_ride_payment(uuid), app.set_ride_payment(uuid, text, date), app.my_ride_payments() TO app_user;

COMMIT;
