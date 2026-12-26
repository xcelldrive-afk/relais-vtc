-- Reprise de paiement TEST : une seule tentative ouverte, historique conservé.
BEGIN;
ALTER TABLE app.pilot_checkout_attempts DROP CONSTRAINT pilot_checkout_attempts_booking_id_key;
ALTER TABLE app.pilot_checkout_attempts ADD COLUMN attempt_no integer NOT NULL DEFAULT 1 CHECK(attempt_no BETWEEN 1 AND 3);
ALTER TABLE app.pilot_checkout_attempts ADD UNIQUE(booking_id,attempt_no);
CREATE UNIQUE INDEX pilot_checkout_one_pending ON app.pilot_checkout_attempts(booking_id) WHERE state='pending';
CREATE UNIQUE INDEX pilot_checkout_one_paid ON app.pilot_checkout_attempts(booking_id) WHERE state='paid';

-- En cas de retour tardif, toute anomalie domine un paiement ou une session plus récente.
CREATE FUNCTION app.pilot_checkout_current(p_booking uuid) RETURNS app.pilot_checkout_attempts
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT a.* FROM app.pilot_checkout_attempts a WHERE a.booking_id=p_booking
 ORDER BY CASE a.state WHEN 'review_required' THEN 0 WHEN 'paid' THEN 1 WHEN 'pending' THEN 2 ELSE 3 END,a.attempt_no DESC LIMIT 1
$$;
CREATE FUNCTION app.pilot_checkout_retryable(b app.bookings,a app.pilot_checkout_attempts) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT COALESCE(a.state IN ('failed','expired') AND a.session_id IS NOT NULL AND a.attempt_no<3
  AND a.booking_id=b.id AND b.pickup_at>now()+interval '50 minutes' AND app.pilot_checkout_eligible(b)
  AND EXISTS(SELECT 1 FROM app.passenger_booking_accounts p WHERE p.booking_id=b.id AND p.passenger_user_id=a.passenger_user_id),false)
$$;
REVOKE ALL ON FUNCTION app.pilot_checkout_current(uuid),app.pilot_checkout_retryable(app.bookings,app.pilot_checkout_attempts) FROM PUBLIC,app_user;

CREATE OR REPLACE FUNCTION app.pilot_required_payment_state(b app.bookings) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE a app.pilot_checkout_attempts; mandatory boolean;
BEGIN
 SELECT * INTO a FROM app.pilot_checkout_current(b.id);
 IF a.id IS NOT NULL THEN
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

CREATE OR REPLACE FUNCTION app.passenger_pilot_checkout(p_ref text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('reference',b.reference,'pickup',b.pickup_address,'dropoff',b.dropoff_address,'pickup_at',b.pickup_at,
  'passengers',b.passengers,'luggage',b.luggage,'driver',d.company_name,'cents',p.total_cents,
  'snapshot',app.pilot_checkout_snapshot(b),'eligible',app.pilot_checkout_eligible(b) AND
   (CASE WHEN a.id IS NULL THEN b.pickup_at>now()+interval '50 minutes' ELSE (a.state='pending' AND a.expires_at>now() AND a.snapshot=app.pilot_checkout_snapshot(b) AND a.passenger_user_id=pa.passenger_user_id) OR app.pilot_checkout_retryable(b,a) END),
  'retryable',app.pilot_checkout_retryable(b,a),
  'payment_state', CASE WHEN a.id IS NULL THEN 'none' ELSE app.pilot_required_payment_state(b) END)
 FROM app.passenger_booking_accounts pa JOIN app.bookings b ON b.id=pa.booking_id
 LEFT JOIN app.drivers d ON d.id=b.assigned_driver_id
 LEFT JOIN app.price_versions p ON p.id=b.price_version_id AND p.booking_id=b.id
 LEFT JOIN LATERAL app.pilot_checkout_current(b.id) a ON true
 WHERE pa.passenger_user_id=app.current_user_id() AND b.reference=p_ref
$$;

CREATE OR REPLACE FUNCTION app.passenger_prepare_pilot_checkout(p_ref text,p_snapshot text,p_cents integer,p_origin text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; a app.pilot_checkout_attempts; snap text; cents bigint; next_no integer;
BEGIN
 IF p_origin IS NULL OR p_origin !~ '^https://[a-z0-9-]+[.]vercel[.]app$' OR p_snapshot IS NULL OR p_snapshot !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
 SELECT bk.* INTO b FROM app.passenger_booking_accounts pa JOIN app.bookings bk ON bk.id=pa.booking_id
 WHERE pa.passenger_user_id=app.current_user_id() AND bk.reference=p_ref FOR UPDATE OF bk;
 IF NOT FOUND OR app.pilot_checkout_eligible(b) IS NOT TRUE THEN RETURN NULL; END IF;
 snap:=app.pilot_checkout_snapshot(b);
 SELECT total_cents INTO cents FROM app.price_versions WHERE id=b.price_version_id AND booking_id=b.id;
 IF snap IS DISTINCT FROM p_snapshot OR cents IS DISTINCT FROM p_cents THEN RETURN NULL; END IF;
 SELECT * INTO a FROM app.pilot_checkout_current(b.id);
 IF a.id IS NOT NULL AND a.state='pending' THEN
  IF a.passenger_user_id IS DISTINCT FROM app.current_user_id() OR a.snapshot IS DISTINCT FROM snap
   OR a.amount_cents IS DISTINCT FROM p_cents OR a.expires_at<=now() THEN RETURN NULL; END IF;
 ELSE
  IF b.pickup_at<=now()+interval '50 minutes' THEN RETURN NULL; END IF;
  IF a.id IS NOT NULL AND (app.pilot_checkout_retryable(b,a) IS NOT TRUE OR a.passenger_user_id IS DISTINCT FROM app.current_user_id()) THEN RETURN NULL; END IF;
  next_no:=COALESCE(a.attempt_no,0)+1;
  INSERT INTO app.pilot_checkout_attempts(booking_id,passenger_user_id,snapshot,amount_cents,expires_at,return_origin,attempt_no)
  VALUES(b.id,app.current_user_id(),snap,p_cents,date_trunc('second',now()+interval '45 minutes'),p_origin,next_no) RETURNING * INTO a;
 END IF;
 RETURN jsonb_build_object('id',a.id,'reference',b.reference,'cents',a.amount_cents,'expiresAt',extract(epoch FROM a.expires_at)::bigint,
  'returnOrigin',a.return_origin,'sessionId',a.session_id);
END $$;

CREATE OR REPLACE FUNCTION app.bind_pilot_checkout(p_attempt uuid,p_session text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE a app.pilot_checkout_attempts; b app.bookings; bid uuid;
BEGIN
 IF p_session IS NULL OR p_session !~ '^cs_test_[A-Za-z0-9_]{1,250}$' THEN RETURN false; END IF;
 SELECT booking_id INTO bid FROM app.pilot_checkout_attempts WHERE id=p_attempt; IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO b FROM app.bookings WHERE id=bid FOR UPDATE;
 SELECT * INTO a FROM app.pilot_checkout_attempts WHERE id=p_attempt FOR UPDATE;
 IF a.state<>'pending' OR a.expires_at<=now() OR app.pilot_checkout_eligible(b) IS NOT TRUE OR a.snapshot IS DISTINCT FROM app.pilot_checkout_snapshot(b)
  OR EXISTS(SELECT 1 FROM app.pilot_checkout_attempts other WHERE other.booking_id=b.id AND other.id<>a.id AND other.state IN ('paid','review_required'))
  OR (a.session_id IS NOT NULL AND a.session_id<>p_session) THEN RETURN false; END IF;
 UPDATE app.pilot_checkout_attempts SET session_id=p_session WHERE id=p_attempt;
 RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION app.confirm_pilot_checkout(p_attempt uuid,p_session text,p_cents integer,p_state text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE a app.pilot_checkout_attempts; b app.bookings; bid uuid; valid boolean;
BEGIN
 IF p_state IS NULL OR p_state NOT IN ('paid','failed','expired') OR p_session IS NULL OR p_session !~ '^cs_test_[A-Za-z0-9_]{1,250}$' THEN RETURN 'ignored'; END IF;
 SELECT booking_id INTO bid FROM app.pilot_checkout_attempts WHERE id=p_attempt; IF NOT FOUND THEN RETURN 'ignored'; END IF;
 SELECT * INTO b FROM app.bookings WHERE id=bid FOR UPDATE;
 SELECT * INTO a FROM app.pilot_checkout_attempts WHERE id=p_attempt FOR UPDATE;
 IF a.amount_cents IS DISTINCT FROM p_cents OR (a.session_id IS NOT NULL AND a.session_id<>p_session) THEN RETURN 'ignored'; END IF;
 IF a.state IN ('paid','review_required') THEN RETURN a.state; END IF;
 IF p_state='paid' THEN
  valid:=a.state='pending' AND a.expires_at>=now() AND b.pickup_at>now() AND b.status='accepted' AND b.assigned_driver_id IS NOT NULL
   AND a.snapshot=app.pilot_checkout_snapshot(b)
   AND NOT EXISTS(SELECT 1 FROM app.pilot_checkout_attempts other WHERE other.booking_id=b.id AND other.id<>a.id AND other.state IN ('paid','review_required'))
   AND EXISTS(SELECT 1 FROM app.drivers d WHERE d.id=b.assigned_driver_id AND d.status='verified')
   AND EXISTS(SELECT 1 FROM app.passenger_booking_accounts pa WHERE pa.booking_id=b.id AND pa.passenger_user_id=a.passenger_user_id);
  UPDATE app.pilot_checkout_attempts SET session_id=p_session,state=CASE WHEN valid THEN 'paid' ELSE 'review_required' END,paid_at=now() WHERE id=a.id RETURNING state INTO p_state;
 ELSIF a.state='pending' THEN
  UPDATE app.pilot_checkout_attempts SET session_id=p_session,state=p_state WHERE id=a.id;
 ELSE RETURN a.state;
 END IF;
 RETURN p_state;
END $$;

COMMIT;
