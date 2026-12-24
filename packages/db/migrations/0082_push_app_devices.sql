-- Notifications de l'appli mobile : un appareil est identifié par son jeton Expo, sans clés de navigateur.
-- claim_push_batch, push_unsubscribe et push_forget (0081) servent aux deux sortes d'appareils, sans changement.
BEGIN;
ALTER TABLE app.push_subscriptions
  ALTER COLUMN p256dh DROP NOT NULL,
  ALTER COLUMN auth DROP NOT NULL,
  DROP CONSTRAINT push_subscriptions_endpoint_check,
  ADD COLUMN ticket text CHECK (length(ticket) BETWEEN 1 AND 100),
  ADD COLUMN ticket_at timestamptz,
  ADD CONSTRAINT push_subscriptions_device_check CHECK (
    (endpoint LIKE 'https://%' AND length(endpoint) <= 1000 AND p256dh IS NOT NULL AND auth IS NOT NULL)
    OR (endpoint ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,100}\]$' AND p256dh IS NULL AND auth IS NULL));

-- Mêmes règles que push_subscribe : un appareil par compte, dix appareils au plus.
CREATE FUNCTION app.push_subscribe_app(p_token text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); sid uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app.drivers WHERE id = me) THEN RAISE EXCEPTION 'Réservé aux chauffeurs' USING ERRCODE = '42501'; END IF;
  IF p_token IS NULL OR p_token NOT LIKE 'Expo%' THEN RAISE EXCEPTION 'Jeton invalide' USING ERRCODE = '22023'; END IF;
  INSERT INTO app.push_subscriptions (driver_id, endpoint) VALUES (me, p_token)
  ON CONFLICT (endpoint) DO UPDATE SET driver_id = me, created_at = now()
  RETURNING id INTO sid;
  DELETE FROM app.push_subscriptions WHERE id IN (
    SELECT id FROM app.push_subscriptions WHERE driver_id = me ORDER BY (id = sid) DESC, created_at DESC OFFSET 10);
  RETURN sid;
END $$;

-- Serveur seulement : dernier envoi de chaque appareil, pour relire l'accusé d'Apple ou de Google.
CREATE FUNCTION app.push_ticket(p_endpoint text, p_ticket text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  -- Un accusé en attente n'est pas remplacé : des envois rapprochés ne repoussent pas le contrôle.
  UPDATE app.push_subscriptions SET ticket = p_ticket, ticket_at = now() WHERE endpoint = p_endpoint AND ticket IS NULL
$$;

-- Accusés prêts après 15 minutes ; chacun n'est rendu qu'une fois.
CREATE FUNCTION app.claim_push_tickets() RETURNS TABLE (endpoint text, ticket text)
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH due AS (
    SELECT s.id, s.endpoint, s.ticket FROM app.push_subscriptions s
    WHERE s.ticket IS NOT NULL AND s.ticket_at < now() - interval '15 minutes'
    ORDER BY s.ticket_at LIMIT 300 FOR UPDATE SKIP LOCKED
  ), cleared AS (
    UPDATE app.push_subscriptions s SET ticket = NULL, ticket_at = NULL FROM due WHERE s.id = due.id
  )
  SELECT due.endpoint, due.ticket FROM due
$$;

REVOKE ALL ON FUNCTION app.push_subscribe_app(text), app.push_ticket(text, text), app.claim_push_tickets() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.push_subscribe_app(text) TO app_user;
COMMIT;
