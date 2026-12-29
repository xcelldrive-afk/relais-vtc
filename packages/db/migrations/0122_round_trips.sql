-- Aller-retour : deux courses réservées en un seul envoi, chez un chauffeur ou confirmées par XCELL. Tout est créé, ou rien.
-- Chaque trajet reste une course entière : prix figé, référence, suivi, annulation, facture. Aucune donnée existante modifiée.
BEGIN;

-- Les deux liens de suivi. Le lien d'une commande XCELL devient celui de la course : la paire reste juste après l'attribution.
CREATE TABLE app.round_trips (
  outbound_token text PRIMARY KEY,
  return_token   text NOT NULL UNIQUE,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (outbound_token <> return_token)
);
CREATE INDEX ON app.round_trips (created_at);
ALTER TABLE app.round_trips ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.round_trips FROM PUBLIC, app_user;
COMMENT ON TABLE app.round_trips IS 'Aller et retour réservés ensemble (0122). Jetons de suivi privés : lecture et écriture par fonctions serveur seulement. Effacés après un an.';

-- Identifiant d'envoi du retour, tiré de celui de l'aller : le même envoi redonne les deux mêmes courses.
CREATE FUNCTION app.return_request_id(p_id uuid) RETURNS uuid LANGUAGE sql IMMUTABLE STRICT SET search_path = app, pg_temp AS $$ SELECT md5(p_id::text || ':retour')::uuid $$;

CREATE FUNCTION app.check_round_trip(p_out jsonb, p_back jsonb) RETURNS void
LANGUAGE plpgsql IMMUTABLE SET search_path = app, pg_temp AS $$
BEGIN
  IF jsonb_typeof(p_out) IS DISTINCT FROM 'object' OR jsonb_typeof(p_back) IS DISTINCT FROM 'object' OR p_out->>'slug' IS DISTINCT FROM p_back->>'slug' OR p_out->>'phone' IS DISTINCT FROM p_back->>'phone' THEN
    RAISE EXCEPTION 'Aller-retour à revoir' USING ERRCODE = '22023'; END IF;
  IF (p_back->>'pickupAt')::timestamptz IS NULL OR (p_back->>'pickupAt')::timestamptz < (p_out->>'pickupAt')::timestamptz + (p_out->>'durationS')::int * interval '1 second' THEN
    RAISE EXCEPTION 'Retour avant la fin de l''aller' USING ERRCODE = '22023'; END IF;
END $$;

-- Serveur seulement. p_passenger : compte passager vérifié sans chauffeur habituel, sinon NULL.
CREATE FUNCTION app.public_round_trip_once(p_id uuid, p_fingerprint text, p_out jsonb, p_back jsonb, p_passenger uuid DEFAULT NULL)
RETURNS TABLE (reference text, tracking_token text, return_token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
DECLARE a record; b record;
BEGIN
  PERFORM app.check_round_trip(p_out, p_back);
  IF p_passenger IS NULL THEN
    SELECT q.reference, q.tracking_token INTO STRICT a FROM app.public_booking_request_once(p_id, p_fingerprint, p_out) q;
    SELECT q.reference, q.tracking_token INTO STRICT b FROM app.public_booking_request_once(app.return_request_id(p_id), p_fingerprint, p_back) q;
  ELSE
    SELECT q.reference, q.tracking_token INTO STRICT a FROM app.public_booking_account_once(p_id, p_fingerprint, p_out, p_passenger) q;
    SELECT q.reference, q.tracking_token INTO STRICT b FROM app.public_booking_account_once(app.return_request_id(p_id), p_fingerprint, p_back, p_passenger) q;
  END IF;
  INSERT INTO app.round_trips (outbound_token, return_token) VALUES (a.tracking_token, b.tracking_token) ON CONFLICT (outbound_token) DO NOTHING;
  RETURN QUERY SELECT a.reference, a.tracking_token, b.tracking_token;
END $$;

CREATE FUNCTION app.place_round_trip(p_out jsonb, p_back jsonb) RETURNS TABLE (reference text, tracking_token text, return_token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
#variable_conflict use_column
DECLARE a record; b record;
BEGIN
  PERFORM app.check_round_trip(p_out, p_back);
  SELECT q.reference, q.tracking_token INTO STRICT a FROM app.place_order(p_out) q;
  SELECT q.reference, q.tracking_token INTO STRICT b FROM app.place_order(p_back || jsonb_build_object('requestId', app.return_request_id((p_out->>'requestId')::uuid))) q;
  INSERT INTO app.round_trips (outbound_token, return_token) VALUES (a.tracking_token, b.tracking_token) ON CONFLICT (outbound_token) DO NOTHING;
  RETURN QUERY SELECT a.reference, a.tracking_token, b.tracking_token;
END $$;

-- L'autre trajet, pour la page de suivi. Le jeton présenté vaut autorisation, comme pour le suivi lui-même.
CREATE FUNCTION app.public_other_leg(p_token text) RETURNS TABLE (token text, is_return boolean, pickup_at timestamptz, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH leg AS (
    SELECT r.return_token AS token, true AS is_return FROM app.round_trips r WHERE r.outbound_token = p_token
    UNION ALL SELECT r.outbound_token, false FROM app.round_trips r WHERE r.return_token = p_token
  )
  SELECT leg.token, leg.is_return, COALESCE(b.pickup_at, o.pickup_at), COALESCE(b.status::text, o.status)
  FROM leg LEFT JOIN app.bookings b ON b.tracking_token = leg.token LEFT JOIN app.orders o ON o.tracking_token = leg.token AND b.id IS NULL
  WHERE COALESCE(b.id, o.id) IS NOT NULL LIMIT 1
$$;

CREATE FUNCTION app.erase_old_round_trips(p_now timestamptz DEFAULT now()) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE n int;
BEGIN
  DELETE FROM app.round_trips WHERE created_at < p_now - interval '1 year';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION app.return_request_id(uuid), app.check_round_trip(jsonb, jsonb), app.public_round_trip_once(uuid, text, jsonb, jsonb, uuid), app.place_round_trip(jsonb, jsonb),
  app.public_other_leg(text), app.erase_old_round_trips(timestamptz) FROM PUBLIC, app_user;

COMMIT;
