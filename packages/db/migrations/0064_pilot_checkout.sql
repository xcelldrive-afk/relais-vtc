-- Paiement TEST distinct de l'acceptation chauffeur. Aucune écriture financière ni changement de statut de course.
BEGIN;
CREATE TABLE app.pilot_checkout_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 booking_id uuid NOT NULL UNIQUE REFERENCES app.bookings(id) ON DELETE RESTRICT,
 passenger_user_id uuid NOT NULL,
 snapshot text NOT NULL CHECK(snapshot ~ '^[0-9a-f]{64}$'),
 amount_cents integer NOT NULL CHECK(amount_cents BETWEEN 50 AND 1000000),
 expires_at timestamptz NOT NULL,
 return_origin text NOT NULL CHECK(return_origin ~ '^https://[a-z0-9-]+[.]vercel[.]app$'),
 session_id text UNIQUE CHECK(session_id ~ '^cs_test_[A-Za-z0-9_]{1,250}$'),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','expired','failed','paid','review_required')),
 paid_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK((state IN ('paid','review_required'))=(paid_at IS NOT NULL))
);
ALTER TABLE app.pilot_checkout_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.pilot_checkout_attempts FROM PUBLIC,app_user;

-- L'empreinte lie le montant, le dossier, le trajet et le chauffeur accepté au choix du passager.
CREATE FUNCTION app.pilot_checkout_snapshot(b app.bookings) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT encode(public.digest(jsonb_build_object('id',b.id,'driver',b.assigned_driver_id,'price',b.price_version_id,
  'pickup',b.pickup_address,'dropoff',b.dropoff_address,'pickup_point',b.pickup_point::text,'dropoff_point',b.dropoff_point::text,
  'pickup_at',b.pickup_at AT TIME ZONE 'UTC','source',b.source,'partner',b.partner_id,'channel',b.channel,'passengers',b.passengers,'luggage',b.luggage,'category',b.vehicle_category,'amount',p.total_cents)::text,'sha256'),'hex')
 FROM app.price_versions p WHERE p.id=b.price_version_id AND p.booking_id=b.id
$$;

CREATE FUNCTION app.pilot_checkout_eligible(b app.bookings) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT b.source IN ('own','public') AND b.channel IN ('page','qr') AND b.status='accepted' AND b.assigned_driver_id IS NOT NULL
  AND b.partner_id IS NULL AND EXISTS(SELECT 1 FROM app.drivers d WHERE d.id=b.assigned_driver_id AND d.status='verified') AND b.pickup_at>now()
  AND EXISTS(SELECT 1 FROM app.price_versions p WHERE p.id=b.price_version_id AND p.booking_id=b.id AND p.total_cents BETWEEN 50 AND 1000000)
$$;

CREATE FUNCTION app.passenger_pilot_checkout(p_ref text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=app,pg_temp AS $$
 SELECT jsonb_build_object('reference',b.reference,'pickup',b.pickup_address,'dropoff',b.dropoff_address,'pickup_at',b.pickup_at,
  'passengers',b.passengers,'luggage',b.luggage,'driver',d.company_name,'cents',p.total_cents,
  'snapshot',app.pilot_checkout_snapshot(b),'eligible',app.pilot_checkout_eligible(b) AND
   (CASE WHEN a.id IS NULL THEN b.pickup_at>now()+interval '50 minutes' ELSE a.state='pending' AND a.expires_at>now() AND a.snapshot=app.pilot_checkout_snapshot(b) END),
  'payment_state', CASE WHEN a.id IS NULL THEN 'none'
    WHEN a.state='paid' AND (b.status='cancelled' OR a.snapshot IS DISTINCT FROM app.pilot_checkout_snapshot(b)) THEN 'review_required'
    WHEN a.state='pending' AND a.expires_at<=now() THEN 'expired' ELSE a.state END)
 FROM app.passenger_booking_accounts pa JOIN app.bookings b ON b.id=pa.booking_id
 LEFT JOIN app.drivers d ON d.id=b.assigned_driver_id
 LEFT JOIN app.price_versions p ON p.id=b.price_version_id AND p.booking_id=b.id
 LEFT JOIN app.pilot_checkout_attempts a ON a.booking_id=b.id AND a.passenger_user_id=pa.passenger_user_id
 WHERE pa.passenger_user_id=app.current_user_id() AND b.reference=p_ref
$$;

CREATE FUNCTION app.passenger_prepare_pilot_checkout(p_ref text,p_snapshot text,p_cents integer,p_origin text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE b app.bookings; a app.pilot_checkout_attempts; snap text; cents bigint;
BEGIN
 IF p_origin IS NULL OR p_origin !~ '^https://[a-z0-9-]+[.]vercel[.]app$' OR p_snapshot IS NULL OR p_snapshot !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
 SELECT bk.* INTO b FROM app.passenger_booking_accounts pa JOIN app.bookings bk ON bk.id=pa.booking_id
 WHERE pa.passenger_user_id=app.current_user_id() AND bk.reference=p_ref FOR UPDATE OF bk;
 IF NOT FOUND OR app.pilot_checkout_eligible(b) IS NOT TRUE THEN RETURN NULL; END IF;
 snap:=app.pilot_checkout_snapshot(b);
 SELECT total_cents INTO cents FROM app.price_versions WHERE id=b.price_version_id AND booking_id=b.id;
 IF snap IS DISTINCT FROM p_snapshot OR cents IS DISTINCT FROM p_cents THEN RETURN NULL; END IF;
 SELECT * INTO a FROM app.pilot_checkout_attempts WHERE booking_id=b.id FOR UPDATE;
 IF FOUND THEN
  IF a.state<>'pending' OR a.passenger_user_id IS DISTINCT FROM app.current_user_id() OR a.snapshot IS DISTINCT FROM snap
   OR a.amount_cents IS DISTINCT FROM p_cents OR a.expires_at<=now() THEN RETURN NULL; END IF;
 ELSE
  IF b.pickup_at<=now()+interval '50 minutes' THEN RETURN NULL; END IF;
  INSERT INTO app.pilot_checkout_attempts(booking_id,passenger_user_id,snapshot,amount_cents,expires_at,return_origin)
  VALUES(b.id,app.current_user_id(),snap,p_cents,date_trunc('second',now()+interval '45 minutes'),p_origin) RETURNING * INTO a;
 END IF;
 RETURN jsonb_build_object('id',a.id,'reference',b.reference,'cents',a.amount_cents,'expiresAt',extract(epoch FROM a.expires_at)::bigint,
  'returnOrigin',a.return_origin,'sessionId',a.session_id);
END $$;

-- Appel serveur après création de la session. Le passager ne peut pas appeler cette fonction.
CREATE FUNCTION app.bind_pilot_checkout(p_attempt uuid,p_session text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE a app.pilot_checkout_attempts; b app.bookings; bid uuid;
BEGIN
 IF p_session IS NULL OR p_session !~ '^cs_test_[A-Za-z0-9_]{1,250}$' THEN RETURN false; END IF;
 SELECT booking_id INTO bid FROM app.pilot_checkout_attempts WHERE id=p_attempt; IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO b FROM app.bookings WHERE id=bid FOR UPDATE;
 SELECT * INTO a FROM app.pilot_checkout_attempts WHERE id=p_attempt FOR UPDATE;
 IF a.state<>'pending' OR a.expires_at<=now() OR app.pilot_checkout_eligible(b) IS NOT TRUE OR a.snapshot IS DISTINCT FROM app.pilot_checkout_snapshot(b)
  OR (a.session_id IS NOT NULL AND a.session_id<>p_session) THEN RETURN false; END IF;
 UPDATE app.pilot_checkout_attempts SET session_id=p_session WHERE id=p_attempt;
 RETURN FOUND;
END $$;

-- Appel serveur après vérification de signature Stripe et contrôles du mode/montant/devise.
-- La serrure cours -> tentative est identique à prepare. Un événement répété n'écrit pas deux règlements.
CREATE FUNCTION app.confirm_pilot_checkout(p_attempt uuid,p_session text,p_cents integer,p_state text) RETURNS text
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
   AND EXISTS(SELECT 1 FROM app.drivers d WHERE d.id=b.assigned_driver_id AND d.status='verified')
   AND EXISTS(SELECT 1 FROM app.passenger_booking_accounts pa WHERE pa.booking_id=b.id AND pa.passenger_user_id=a.passenger_user_id);
  UPDATE app.pilot_checkout_attempts SET session_id=p_session,state=CASE WHEN valid THEN 'paid' ELSE 'review_required' END,paid_at=now() WHERE id=a.id RETURNING state INTO p_state;
 ELSIF a.state='pending' THEN
  UPDATE app.pilot_checkout_attempts SET session_id=p_session,state=p_state WHERE id=a.id;
 ELSE RETURN a.state;
 END IF;
 RETURN p_state;
END $$;

REVOKE ALL ON FUNCTION app.pilot_checkout_snapshot(app.bookings),app.pilot_checkout_eligible(app.bookings),app.bind_pilot_checkout(uuid,text),app.confirm_pilot_checkout(uuid,text,integer,text) FROM PUBLIC,app_user;
REVOKE ALL ON FUNCTION app.passenger_pilot_checkout(text),app.passenger_prepare_pilot_checkout(text,text,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.passenger_pilot_checkout(text),app.passenger_prepare_pilot_checkout(text,text,integer,text) TO app_user;
COMMIT;
