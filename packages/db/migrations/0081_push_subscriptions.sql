-- Notifications push : appareils inscrits volontairement par un chauffeur, envoi sans doublon.
BEGIN;
ALTER TABLE app.notifications ADD COLUMN pushed_at timestamptz;

CREATE TABLE app.push_subscriptions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id  uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  endpoint   text NOT NULL UNIQUE CHECK (endpoint LIKE 'https://%' AND length(endpoint) <= 1000),
  p256dh     text NOT NULL CHECK (length(p256dh) BETWEEN 40 AND 200),
  auth       text NOT NULL CHECK (length(auth) BETWEEN 10 AND 100),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_subscriptions_driver ON app.push_subscriptions (driver_id);
ALTER TABLE app.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.push_subscriptions FROM PUBLIC, app_user;

-- Un appareil n'appartient qu'à un compte : se reconnecter avec un autre compte le rattache à celui-ci.
CREATE FUNCTION app.push_subscribe(p_endpoint text, p_p256dh text, p_auth text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); sid uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app.drivers WHERE id = me) THEN RAISE EXCEPTION 'Réservé aux chauffeurs' USING ERRCODE = '42501'; END IF;
  INSERT INTO app.push_subscriptions (driver_id, endpoint, p256dh, auth) VALUES (me, p_endpoint, p_p256dh, p_auth)
  ON CONFLICT (endpoint) DO UPDATE SET driver_id = me, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, created_at = now()
  RETURNING id INTO sid;
  -- Dix appareils au plus par chauffeur : les plus anciens sont retirés.
  DELETE FROM app.push_subscriptions WHERE id IN (
    SELECT id FROM app.push_subscriptions WHERE driver_id = me ORDER BY (id = sid) DESC, created_at DESC OFFSET 10);
  RETURN sid;
END $$;

CREATE FUNCTION app.push_unsubscribe(p_id uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  DELETE FROM app.push_subscriptions WHERE id = p_id AND driver_id = app.current_user_id()
$$;

-- Serveur seulement : réserve les notifications récentes à envoyer. Chacune n'est rendue qu'une fois.
CREATE FUNCTION app.claim_push_batch(p_limit int DEFAULT 200)
RETURNS TABLE (kind app.notification_kind, title text, body text, link text, share_id uuid, endpoint text, p256dh text, auth text)
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH picked AS (
    SELECT n.id FROM app.notifications n
    WHERE n.pushed_at IS NULL AND n.read_at IS NULL AND n.kind IN ('new_offer', 'offer_accepted')
      AND n.created_at > now() - interval '10 minutes'
      AND EXISTS (SELECT 1 FROM app.push_subscriptions s WHERE s.driver_id = n.recipient_id)
    ORDER BY n.id LIMIT least(greatest(p_limit, 1), 500) FOR UPDATE SKIP LOCKED
  ), claimed AS (
    UPDATE app.notifications n SET pushed_at = now() FROM picked WHERE n.id = picked.id RETURNING n.*
  )
  SELECT c.kind, c.title, c.body, c.link, c.share_id, s.endpoint, s.p256dh, s.auth
  FROM claimed c JOIN app.push_subscriptions s ON s.driver_id = c.recipient_id
$$;

CREATE FUNCTION app.push_forget(p_endpoint text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  DELETE FROM app.push_subscriptions WHERE endpoint = p_endpoint
$$;

REVOKE ALL ON FUNCTION app.push_subscribe(text, text, text), app.push_unsubscribe(uuid),
  app.claim_push_batch(int), app.push_forget(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.push_subscribe(text, text, text), app.push_unsubscribe(uuid) TO app_user;
COMMIT;
