-- Relais VTC — migration 0010 : abonnement à l'agenda (lien iCal privé, un par chauffeur).
-- Seule l'empreinte SHA-256 du jeton est gardée. Le flux ne contient ni téléphone, ni e-mail, ni prix, ni notes.

BEGIN;

CREATE TABLE app.calendar_feeds (
  driver_id    uuid PRIMARY KEY REFERENCES app.drivers(id) ON DELETE CASCADE,
  token_hash   bytea NOT NULL UNIQUE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_read_at timestamptz
);
-- Aucun accès direct : tout passe par les fonctions ci-dessous.
ALTER TABLE app.calendar_feeds ENABLE ROW LEVEL SECURITY;

-- Crée (ou remplace) le lien du chauffeur connecté ; l'ancien cesse de marcher. Renvoie le jeton, affiché une seule fois.
CREATE OR REPLACE FUNCTION app.create_calendar_feed() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE
  me uuid := app.current_user_id();
  tok text;
BEGIN
  IF me IS NULL OR NOT EXISTS (SELECT 1 FROM app.drivers WHERE id = me) THEN
    RAISE EXCEPTION 'Réservé aux chauffeurs' USING ERRCODE = '42501';
  END IF;
  tok := translate(encode(public.gen_random_bytes(32), 'base64'), '+/=', '-_');
  INSERT INTO app.calendar_feeds (driver_id, token_hash) VALUES (me, public.digest(tok, 'sha256'))
  ON CONFLICT (driver_id) DO UPDATE SET token_hash = EXCLUDED.token_hash, created_at = now(), last_read_at = NULL;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (me, 'calendar_feed.created', 'drivers', me);
  RETURN tok;
END $$;

CREATE OR REPLACE FUNCTION app.revoke_calendar_feed() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id();
BEGIN
  DELETE FROM app.calendar_feeds WHERE driver_id = me;
  IF FOUND THEN
    INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (me, 'calendar_feed.revoked', 'drivers', me);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION app.calendar_feed_state() RETURNS TABLE (created_at timestamptz, last_read_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT f.created_at, f.last_read_at FROM app.calendar_feeds f WHERE f.driver_id = app.current_user_id()
$$;

-- Courses d'un jeton (serveur seulement, rôle propriétaire) : 30 jours passés à 365 jours à venir, sans les annulées.
-- Le nom du client n'apparaît que pour le détenteur ; driven_by_me dit si le chauffeur fait lui-même la course.
CREATE OR REPLACE FUNCTION app.calendar_feed_rides(p_token text)
RETURNS TABLE (id uuid, reference text, pickup_at timestamptz, duration_s integer, pickup_address text, dropoff_address text,
               status app.booking_status, client_name text, driven_by_me boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid;
BEGIN
  UPDATE app.calendar_feeds f SET last_read_at = now() WHERE f.token_hash = public.digest(p_token, 'sha256')
  RETURNING f.driver_id INTO me;
  IF me IS NULL THEN RETURN; END IF;
  RETURN QUERY
    SELECT b.id, b.reference, b.pickup_at, pv.duration_s, b.pickup_address, b.dropoff_address, b.status,
           CASE WHEN b.owner_driver_id = me THEN c.full_name END,
           COALESCE(b.assigned_driver_id, b.owner_driver_id) = me
    FROM app.bookings b
    LEFT JOIN app.price_versions pv ON pv.id = b.price_version_id
    LEFT JOIN app.clients c ON c.id = b.client_id
    WHERE (b.owner_driver_id = me OR b.assigned_driver_id = me)
      AND b.status <> 'cancelled'
      AND b.pickup_at >= now() - interval '30 days' AND b.pickup_at < now() + interval '365 days'
    ORDER BY b.pickup_at
    LIMIT 1000;
END $$;

REVOKE ALL ON FUNCTION app.create_calendar_feed(), app.revoke_calendar_feed(), app.calendar_feed_state(),
  app.calendar_feed_rides(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.create_calendar_feed(), app.revoke_calendar_feed(), app.calendar_feed_state() TO app_user;

COMMIT;
