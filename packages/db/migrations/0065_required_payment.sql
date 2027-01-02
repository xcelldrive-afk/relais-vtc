-- Validation de test : activation distincte, uniquement par le propriétaire de la base pilote.
BEGIN;
CREATE TABLE app.pilot_payment_policy (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 required boolean NOT NULL DEFAULT false
);
INSERT INTO app.pilot_payment_policy DEFAULT VALUES;
ALTER TABLE app.pilot_payment_policy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.pilot_payment_policy FROM PUBLIC,app_user;

CREATE FUNCTION app.pilot_required_payment_state(b app.bookings) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE a app.pilot_checkout_attempts; mandatory boolean;
BEGIN
 SELECT * INTO a FROM app.pilot_checkout_attempts WHERE booking_id=b.id;
 IF FOUND THEN
  IF a.state='paid' AND (b.status='cancelled' OR a.snapshot IS DISTINCT FROM app.pilot_checkout_snapshot(b)
    OR (b.status='accepted' AND NOT EXISTS(SELECT 1 FROM app.drivers d WHERE d.id=b.assigned_driver_id AND d.status='verified'))
    OR NOT EXISTS(SELECT 1 FROM app.passenger_booking_accounts p WHERE p.booking_id=b.id AND p.passenger_user_id=a.passenger_user_id)) THEN RETURN 'review_required'; END IF;
  IF a.state='pending' AND (b.status='cancelled' OR a.snapshot IS DISTINCT FROM app.pilot_checkout_snapshot(b)) THEN RETURN 'review_required'; END IF;
  IF a.state='pending' AND a.expires_at<=now() THEN RETURN 'expired'; END IF;
  RETURN a.state;
 END IF;
 SELECT required INTO mandatory FROM app.pilot_payment_policy WHERE singleton;
 IF NOT COALESCE(mandatory,false) OR b.status NOT IN ('confirmed','accepted') OR b.source NOT IN ('own','public')
    OR b.channel IS NULL OR b.channel NOT IN ('page','qr') OR b.partner_id IS NOT NULL
    OR NOT EXISTS(SELECT 1 FROM app.passenger_booking_accounts p WHERE p.booking_id=b.id) THEN RETURN 'not_required'; END IF;
 IF b.status='accepted' AND (b.pickup_at<=now()+interval '50 minutes' OR app.pilot_checkout_eligible(b) IS NOT TRUE) THEN RETURN 'unavailable'; END IF;
 RETURN 'required';
END $$;

CREATE FUNCTION app.pilot_payment_state_by_ref(p_ref text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT app.pilot_required_payment_state(b) FROM app.bookings b WHERE b.reference=p_ref AND
  (b.owner_driver_id=app.current_user_id() OR b.assigned_driver_id=app.current_user_id()
   OR EXISTS(SELECT 1 FROM app.passenger_booking_accounts pa WHERE pa.booking_id=b.id AND pa.passenger_user_id=app.current_user_id())
   OR EXISTS(SELECT 1 FROM app.profiles p WHERE p.id=app.current_user_id() AND p.role='admin'))
$$;
CREATE FUNCTION app.pilot_payment_states(p_refs text[]) RETURNS TABLE(reference text,state text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT b.reference,app.pilot_payment_state_by_ref(b.reference) FROM app.bookings b
 WHERE cardinality(p_refs)<=100 AND b.reference=ANY(p_refs) AND app.pilot_payment_state_by_ref(b.reference) IS NOT NULL
$$;
CREATE FUNCTION app.public_pilot_payment_state(p_token text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT app.pilot_required_payment_state(b) FROM app.bookings b WHERE b.tracking_token=p_token
$$;
CREATE FUNCTION app.guard_pilot_paid_departure() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE state text;
BEGIN
 -- Un dossier web couvert ne peut pas être reclassé pour éviter le règlement.
 IF OLD.status IN ('draft','quoted','confirmed','accepted') AND OLD.source IN ('own','public')
    AND OLD.channel IN ('page','qr') AND OLD.partner_id IS NULL
    AND EXISTS(SELECT 1 FROM app.passenger_booking_accounts p WHERE p.booking_id=OLD.id)
    AND (EXISTS(SELECT 1 FROM app.pilot_payment_policy WHERE singleton AND required)
      OR EXISTS(SELECT 1 FROM app.pilot_checkout_attempts a WHERE a.booking_id=OLD.id))
    AND (NEW.source IS DISTINCT FROM OLD.source OR NEW.channel IS DISTINCT FROM OLD.channel OR NEW.partner_id IS DISTINCT FROM OLD.partner_id) THEN
  RAISE EXCEPTION 'Périmètre du règlement de test figé' USING ERRCODE='P0065';
 END IF;
 IF OLD.status IN ('accepted','confirmed') AND NEW.status IN ('en_route','arrived','on_board','completed','no_show') AND OLD.status<>NEW.status THEN
  state:=app.pilot_required_payment_state(OLD);
  IF state NOT IN ('paid','not_required') OR
    (state='paid' AND app.pilot_checkout_snapshot(NEW) IS DISTINCT FROM app.pilot_checkout_snapshot(OLD)) THEN
   RAISE EXCEPTION 'Validation du règlement de test requise' USING ERRCODE='P0065';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER pilot_paid_departure BEFORE UPDATE OF status,source,channel,partner_id ON app.bookings
 FOR EACH ROW EXECUTE FUNCTION app.guard_pilot_paid_departure();
REVOKE ALL ON FUNCTION app.pilot_required_payment_state(app.bookings),app.public_pilot_payment_state(text),app.guard_pilot_paid_departure() FROM PUBLIC,app_user;
REVOKE ALL ON FUNCTION app.pilot_payment_state_by_ref(text),app.pilot_payment_states(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.pilot_payment_state_by_ref(text),app.pilot_payment_states(text[]) TO app_user;
COMMIT;
