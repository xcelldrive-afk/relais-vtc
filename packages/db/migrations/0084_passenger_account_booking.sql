-- Historique privé pour un compte vérifié sans chauffeur référent.
-- Les fonctions sont réservées au serveur ; aucun rattachement CRM ni partage automatique.
BEGIN;
CREATE FUNCTION app.public_booking_account_replay(p_id uuid,p_fingerprint text,p_passenger uuid)
RETURNS TABLE(reference text,tracking_token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE attempt app.public_booking_attempts%ROWTYPE;
BEGIN
 IF p_passenger IS NULL THEN RAISE EXCEPTION 'Compte non valide' USING ERRCODE='P4091'; END IF;
 IF p_id IS NULL OR p_fingerprint IS NULL OR p_fingerprint !~ '^[0-9a-f]{64}$' THEN
  RAISE EXCEPTION 'Tentative non valide' USING ERRCODE='22023';
 END IF;
 SELECT a.* INTO attempt FROM app.public_booking_attempts a WHERE a.request_id=p_id;
 IF NOT FOUND THEN RETURN; END IF;
 IF attempt.fingerprint<>p_fingerprint OR NOT EXISTS(
  SELECT 1 FROM app.passenger_booking_accounts m WHERE m.booking_id=attempt.booking_id AND m.passenger_user_id=p_passenger
 ) THEN RAISE EXCEPTION 'Tentative déjà utilisée' USING ERRCODE='P4090'; END IF;
 RETURN QUERY SELECT b.reference,b.tracking_token FROM app.bookings b WHERE b.id=attempt.booking_id;
END $$;

CREATE FUNCTION app.public_booking_account_once(p_id uuid,p_fingerprint text,p_payload jsonb,p_passenger uuid)
RETURNS TABLE(reference text,tracking_token text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE bid uuid;
BEGIN
 IF p_passenger IS NULL OR p_payload IS NULL OR jsonb_typeof(p_payload)<>'object'
  OR p_payload ?| ARRAY['linkedAccountId','networkRequested'] THEN
  RAISE EXCEPTION 'Compte non valide' USING ERRCODE='P4091';
 END IF;
 IF p_id IS NULL OR p_fingerprint IS NULL OR p_fingerprint !~ '^[0-9a-f]{64}$' THEN
  RAISE EXCEPTION 'Tentative non valide' USING ERRCODE='22023';
 END IF;
 -- Même verrou que la demande invitée : impossible de reprendre sa tentative.
 PERFORM pg_advisory_xact_lock(hashtextextended('relais:web:booking:'||p_id::text,0));
 RETURN QUERY SELECT r.reference,r.tracking_token FROM app.public_booking_account_replay(p_id,p_fingerprint,p_passenger) r;
 IF FOUND THEN RETURN; END IF;
 -- Même verrou que l'acceptation d'invitation ; la nouvelle demande ne contourne jamais un référent.
 PERFORM pg_advisory_xact_lock(hashtextextended('relais:passenger:referent:'||p_passenger::text,0));
 IF EXISTS(SELECT 1 FROM app.client_account_links l WHERE l.passenger_user_id=p_passenger) THEN
  RAISE EXCEPTION 'Rattachement non valide' USING ERRCODE='P4091';
 END IF;
 SELECT q.booking_id INTO STRICT bid FROM app.public_booking_request(p_payload) q;
 INSERT INTO app.passenger_booking_accounts(booking_id,passenger_user_id) VALUES(bid,p_passenger);
 INSERT INTO app.public_booking_attempts(request_id,fingerprint,booking_id) VALUES(p_id,p_fingerprint,bid);
 RETURN QUERY SELECT b.reference,b.tracking_token FROM app.bookings b WHERE b.id=bid;
END $$;
REVOKE ALL ON FUNCTION app.public_booking_account_replay(uuid,text,uuid),app.public_booking_account_once(uuid,text,jsonb,uuid) FROM PUBLIC,app_user;

-- Sérialise l'acceptation de l'invitation avec une première réservation authentifiée.
CREATE OR REPLACE FUNCTION app.claim_client_invite_v2(p_hash text,p_email text,p_phone text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE cid uuid; c app.clients; kind text; inserted uuid;
BEGIN
  IF app.current_user_id() IS NULL OR p_hash IS NULL OR p_hash !~ '^[0-9a-f]{64}$' THEN RETURN 'invalid'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('relais:passenger:referent:'||app.current_user_id()::text,0));
  SELECT client_id INTO cid FROM app.client_account_invites WHERE token_hash=p_hash;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  SELECT * INTO c FROM app.clients WHERE id=cid FOR UPDATE;
  IF NOT FOUND OR c.owner_driver_id=app.current_user_id() OR NOT app.is_verified_driver(c.owner_driver_id) THEN RETURN 'invalid'; END IF;
  SELECT identity_kind INTO kind FROM app.client_account_invites WHERE client_id=cid AND token_hash=p_hash AND expires_at>now() FOR UPDATE;
  IF NOT FOUND THEN RETURN 'invalid'; END IF;
  IF kind='email' AND (p_email IS NULL OR c.email IS NULL OR lower(trim(c.email))<>lower(trim(p_email))) THEN RETURN 'invalid'; END IF;
  IF kind='phone' AND (p_phone IS NULL OR p_phone !~ '^\+[0-9]{8,15}$' OR app.client_phone_e164(c.phone) IS DISTINCT FROM p_phone) THEN RETURN 'invalid'; END IF;
  IF EXISTS(SELECT 1 FROM app.client_account_links WHERE passenger_user_id=app.current_user_id()) THEN RETURN 'already_linked'; END IF;
  INSERT INTO app.client_account_links(client_id,passenger_user_id,identity_kind) VALUES(cid,app.current_user_id(),kind) ON CONFLICT DO NOTHING RETURNING client_id INTO inserted;
  IF inserted IS NULL THEN RETURN 'already_linked'; END IF;
  DELETE FROM app.client_account_invites WHERE client_id=cid;
  RETURN 'linked';
END $$;

COMMIT;
