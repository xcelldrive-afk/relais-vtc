-- Retard annoncé du client (vol, train) : l'attente avant « client absent » repart de la nouvelle arrivée.
-- Annoncé par le client avec son lien de suivi (3 fois au plus) ou par un chauffeur de la course, 6 h au plus après l'heure prévue.
-- Un chauffeur ne peut pas raccourcir un retard déjà annoncé. L'heure du rendez-vous et le prix ne changent pas.
BEGIN;

ALTER TABLE app.bookings ADD COLUMN client_delay_until timestamptz;
COMMENT ON COLUMN app.bookings.client_delay_until IS 'Arrivée annoncée du client quand il est en retard ; NULL : à l''heure.';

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
    NEW.client_delay_until := NULL;
  END IF;
  RETURN NEW;
END $$;

-- Règles communes ; p_actor NULL : le client. Jamais appelée directement par l'appli.
CREATE FUNCTION app.set_client_delay(p_booking_id uuid, p_until timestamptz, p_actor uuid, p_action text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE b app.bookings;
BEGIN
  SELECT * INTO b FROM app.bookings WHERE id = p_booking_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF b.status NOT IN ('confirmed', 'accepted', 'en_route', 'arrived') THEN
    RAISE EXCEPTION 'Course non confirmée, démarrée avec le client ou close' USING ERRCODE = 'P0001';
  END IF;
  IF p_until IS NULL OR p_until <= b.pickup_at OR p_until > b.pickup_at + interval '6 hours' OR p_until <= now()
     OR (p_actor IS NOT NULL AND p_until < b.client_delay_until) THEN
    RAISE EXCEPTION 'Heure d''arrivée refusée' USING ERRCODE = '22023';
  END IF;
  UPDATE app.bookings SET client_delay_until = p_until WHERE id = b.id;
  INSERT INTO app.notifications (recipient_id, kind, title, body, link)
  SELECT d.id, 'ride_status', 'Client en retard',
         'Arrivée annoncée le ' || app.fmt_paris(p_until) || ' · course du ' || app.fmt_paris(b.pickup_at), '/espace/courses/' || b.id
  FROM app.drivers d WHERE d.id IN (b.owner_driver_id, b.assigned_driver_id) AND d.id IS DISTINCT FROM p_actor;
  INSERT INTO app.audit_logs (actor_id, action, entity, entity_id) VALUES (p_actor, p_action, 'bookings', b.id);
END $$;
REVOKE ALL ON FUNCTION app.set_client_delay(uuid, timestamptz, uuid, text) FROM PUBLIC, app_user;

CREATE FUNCTION app.report_client_delay(p_booking_id uuid, p_until timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id();
BEGIN
  IF me IS NULL OR NOT EXISTS (SELECT 1 FROM app.bookings WHERE id = p_booking_id AND me IN (owner_driver_id, assigned_driver_id)) THEN
    RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002';
  END IF;
  PERFORM app.set_client_delay(p_booking_id, p_until, me, 'booking.client_delay');
END $$;
REVOKE ALL ON FUNCTION app.report_client_delay(uuid, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.report_client_delay(uuid, timestamptz) TO app_user;

-- Serveur seulement, avec le lien de suivi du client.
CREATE FUNCTION app.public_report_delay(p_token text, p_until timestamptz) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE bid uuid;
BEGIN
  SELECT id INTO bid FROM app.bookings WHERE tracking_token = p_token FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Course introuvable' USING ERRCODE = 'P0002'; END IF;
  IF (SELECT count(*) FROM app.audit_logs WHERE entity = 'bookings' AND entity_id = bid AND action = 'booking.client_delay_by_client') >= 3 THEN
    RAISE EXCEPTION 'Trop d''annonces de retard' USING ERRCODE = 'P0088';
  END IF;
  PERFORM app.set_client_delay(bid, p_until, NULL, 'booking.client_delay_by_client');
END $$;
CREATE FUNCTION app.public_client_delay(p_token text) RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT client_delay_until FROM app.bookings WHERE tracking_token = p_token
$$;
REVOKE ALL ON FUNCTION app.public_report_delay(text, timestamptz), app.public_client_delay(text) FROM PUBLIC, app_user;

-- Une colonne de plus ; les anciennes gardent leur nom.
DROP FUNCTION app.no_show_from(uuid);
CREATE FUNCTION app.no_show_from(p_booking_id uuid) RETURNS TABLE (from_at timestamptz, wait_min integer, delay_until timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT greatest(b.pickup_at, b.client_delay_until) + w.m * interval '1 minute', w.m, b.client_delay_until
  FROM app.bookings b CROSS JOIN LATERAL (SELECT app.no_show_wait_of(b.no_show_bp, b.no_show_wait_min, b.pickup_address) AS m) w
  WHERE b.id = p_booking_id AND app.current_user_id() IN (b.owner_driver_id, b.assigned_driver_id)
$$;
REVOKE ALL ON FUNCTION app.no_show_from(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.no_show_from(uuid) TO app_user;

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
       AND now() < greatest(b.pickup_at, b.client_delay_until)
                 + app.no_show_wait_of(b.no_show_bp, b.no_show_wait_min, b.pickup_address) * interval '1 minute' THEN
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
