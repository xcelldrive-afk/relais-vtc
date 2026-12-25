-- Temps d'attente avant de déclarer le client absent : 60 min à l'aéroport (décision de Mehdi du 25/12/2026),
-- 45 min à la gare, 15 min ailleurs. Compté depuis l'heure du rendez-vous, figé sur la course, recalculé si le départ change.
-- Courses sans la règle des 75 % (anciennes, plateformes, assistance) : l'heure du rendez-vous, comme avant.
BEGIN;

-- Le lieu lui-même, pas une rue ou un hôtel qui en porte le nom. Même règle dans packages/shared/src/money.ts (noShowWaitMin).
CREATE FUNCTION app.no_show_wait(p_address text) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = app, pg_temp AS $$
  SELECT CASE
    WHEN p_address ~* '(^|,)\s*a[ée]roport\M' OR p_address ~* '\mairport\s*(,|$)' THEN 60
    WHEN p_address ~* '(^|,)\s*gare\M' THEN 45
    ELSE 15 END
$$;

ALTER TABLE app.bookings ADD COLUMN no_show_wait_min integer CHECK (no_show_wait_min BETWEEN 0 AND 240);
COMMENT ON COLUMN app.bookings.no_show_wait_min IS 'Minutes d''attente après l''heure du rendez-vous avant de déclarer le client absent.';

CREATE FUNCTION app.no_show_wait_of(p_bp integer, p_wait integer, p_address text) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = app, pg_temp AS $$
  SELECT CASE WHEN p_bp IS NULL THEN 0 ELSE coalesce(p_wait, app.no_show_wait(p_address)) END
$$;

CREATE OR REPLACE FUNCTION app.bookings_no_show_fixed() RETURNS trigger
LANGUAGE plpgsql SET search_path = app, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.no_show_bp := OLD.no_show_bp;
    NEW.no_show_wait_min := CASE WHEN NEW.pickup_address IS DISTINCT FROM OLD.pickup_address AND OLD.no_show_bp IS NOT NULL
                                 THEN app.no_show_wait(NEW.pickup_address) ELSE OLD.no_show_wait_min END;
  ELSE
    NEW.no_show_bp := CASE WHEN NEW.source IN ('own', 'public') THEN 7500 END;
    NEW.no_show_wait_min := CASE WHEN NEW.no_show_bp IS NOT NULL THEN app.no_show_wait(NEW.pickup_address) END;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER bookings_no_show_fixed ON app.bookings;
CREATE TRIGGER bookings_no_show_fixed BEFORE INSERT OR UPDATE OF no_show_bp, no_show_wait_min, pickup_address ON app.bookings
  FOR EACH ROW EXECUTE FUNCTION app.bookings_no_show_fixed();

-- À partir de quand le chauffeur peut déclarer le client absent.
CREATE FUNCTION app.no_show_from(p_booking_id uuid) RETURNS TABLE (from_at timestamptz, wait_min integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.pickup_at + w.m * interval '1 minute', w.m
  FROM app.bookings b CROSS JOIN LATERAL (SELECT app.no_show_wait_of(b.no_show_bp, b.no_show_wait_min, b.pickup_address) AS m) w
  WHERE b.id = p_booking_id AND app.current_user_id() IN (b.owner_driver_id, b.assigned_driver_id)
$$;
REVOKE ALL ON FUNCTION app.no_show_from(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.no_show_from(uuid) TO app_user;

-- Serveur seulement : le délai que le client lit avec son lien de suivi ou de devis.
CREATE FUNCTION app.public_no_show_wait(p_token text) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT app.no_show_wait_of(b.no_show_bp, b.no_show_wait_min, b.pickup_address) FROM app.bookings b
  WHERE b.tracking_token = p_token
     OR b.id = (SELECT q.booking_id FROM app.quotes q WHERE q.token_hash = public.digest(p_token, 'sha256'))
$$;
REVOKE ALL ON FUNCTION app.public_no_show_wait(text) FROM PUBLIC, app_user;

CREATE OR REPLACE FUNCTION app.set_booking_status(p_booking_id uuid, p_status app.booking_status)
RETURNS app.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'app', 'pg_temp'
AS $$
DECLARE
  me uuid := app.current_user_id();
  b  app.bookings;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF p_status IN ('en_route', 'arrived', 'on_board', 'completed', 'no_show') THEN
    IF me IS DISTINCT FROM b.assigned_driver_id THEN
      RAISE EXCEPTION 'Seul le chauffeur qui roule change ce statut' USING ERRCODE = '42501';
    END IF;
    -- Un montant est dû : pas de « client absent » avant la fin de l'attente.
    IF p_status = 'no_show' AND b.status = 'arrived'
       AND now() < b.pickup_at + app.no_show_wait_of(b.no_show_bp, b.no_show_wait_min, b.pickup_address) * interval '1 minute' THEN
      RAISE EXCEPTION 'Client encore attendu' USING ERRCODE = 'P0086';
    END IF;
  ELSIF me IS DISTINCT FROM b.owner_driver_id THEN
    RAISE EXCEPTION 'Seul le détenteur de la course change ce statut' USING ERRCODE = '42501';
  END IF;
  -- Le détenteur qui roule lui-même passe directement à « acceptée ».
  UPDATE app.bookings
     SET status = p_status,
         assigned_driver_id = CASE WHEN p_status = 'accepted' AND assigned_driver_id IS NULL THEN me ELSE assigned_driver_id END
   WHERE id = b.id RETURNING * INTO b;
  RETURN b;
END $$;

COMMIT;
