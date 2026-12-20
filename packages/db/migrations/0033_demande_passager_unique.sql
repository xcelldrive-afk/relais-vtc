-- Une seule demande créée par tentative de formulaire web passager.
BEGIN;

CREATE TABLE app.public_booking_attempts (
  request_id uuid PRIMARY KEY,
  fingerprint text NOT NULL CHECK (fingerprint ~ '^[0-9a-f]{64}$'),
  booking_id uuid NOT NULL UNIQUE REFERENCES app.bookings(id) ON DELETE CASCADE
);

ALTER TABLE app.public_booking_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE app.public_booking_attempts FROM PUBLIC, app_user;

-- Serveur uniquement : réaffiche un reçu si l'identifiant et le contenu concordent.
CREATE FUNCTION app.public_booking_replay(p_id uuid, p_fingerprint text)
RETURNS TABLE (reference text, tracking_token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  attempt app.public_booking_attempts%ROWTYPE;
BEGIN
  IF p_id IS NULL OR p_fingerprint IS NULL OR p_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Tentative non valide' USING ERRCODE = '22023';
  END IF;
  SELECT a.* INTO attempt FROM app.public_booking_attempts a WHERE a.request_id = p_id;
  IF NOT FOUND THEN RETURN; END IF;
  IF attempt.fingerprint <> p_fingerprint THEN
    RAISE EXCEPTION 'Tentative déjà utilisée' USING ERRCODE = 'P4090';
  END IF;
  RETURN QUERY SELECT b.reference, b.tracking_token FROM app.bookings b WHERE b.id = attempt.booking_id;
END $$;

-- Le verrou transactionnel précède l'enregistrement de la course, des notifications et du reçu.
CREATE FUNCTION app.public_booking_request_once(p_id uuid, p_fingerprint text, p_payload jsonb)
RETURNS TABLE (reference text, tracking_token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  v_booking_id uuid;
BEGIN
  IF p_id IS NULL OR p_fingerprint IS NULL OR p_fingerprint !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Tentative non valide' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('relais:web:booking:' || p_id::text, 0));
  RETURN QUERY SELECT r.reference, r.tracking_token FROM app.public_booking_replay(p_id, p_fingerprint) r;
  IF FOUND THEN RETURN; END IF;
  SELECT q.booking_id INTO STRICT v_booking_id FROM app.public_booking_request(p_payload) q;
  INSERT INTO app.public_booking_attempts (request_id, fingerprint, booking_id)
  VALUES (p_id, p_fingerprint, v_booking_id);
  RETURN QUERY SELECT b.reference, b.tracking_token FROM app.bookings b WHERE b.id = v_booking_id;
END $$;

REVOKE ALL ON FUNCTION app.public_booking_replay(uuid, text),
  app.public_booking_request_once(uuid, text, jsonb) FROM PUBLIC, app_user;

COMMIT;
