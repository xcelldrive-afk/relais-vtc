-- Consentement GPS explicite, révocable et propre à une activation. Aucun historique de position.
BEGIN;
CREATE TABLE app.ride_position_consents (
  booking_id uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  session_id uuid NOT NULL,
  expires_at timestamptz NOT NULL
);
ALTER TABLE app.ride_position_consents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.ride_position_consents FROM PUBLIC, app_user;

-- Le même verrou de réservation sérialise début, écriture, arrêt et changement de chauffeur.
CREATE FUNCTION app.ride_position_begin(p_booking uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); sid uuid := gen_random_uuid();
BEGIN
  PERFORM 1 FROM app.bookings b WHERE b.id=p_booking AND b.assigned_driver_id=me AND b.status IN ('en_route','arrived','on_board') FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO app.ride_position_consents (booking_id,driver_id,session_id,expires_at) VALUES(p_booking,me,sid,clock_timestamp()+interval '12 hours')
    ON CONFLICT(booking_id) DO UPDATE SET driver_id=me,session_id=sid,expires_at=EXCLUDED.expires_at;
  DELETE FROM app.ride_positions WHERE booking_id=p_booking;
  RETURN sid;
END $$;

CREATE FUNCTION app.ride_position_set_authorized(p_booking uuid,p_session uuid,p_lat float8,p_lon float8) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid := app.current_user_id();
BEGIN
  PERFORM 1 FROM app.bookings b WHERE b.id=p_booking AND b.assigned_driver_id=me AND b.status IN ('en_route','arrived','on_board') FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF NOT EXISTS(SELECT 1 FROM app.ride_position_consents c WHERE c.booking_id=p_booking AND c.driver_id=me AND c.session_id=p_session AND c.expires_at>clock_timestamp()) THEN RETURN false; END IF;
  RETURN app.ride_position_set(p_booking,p_lat,p_lon);
END $$;

CREATE FUNCTION app.ride_position_stop_authorized(p_booking uuid,p_session uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid := app.current_user_id();
BEGIN
  PERFORM 1 FROM app.bookings b WHERE b.id=p_booking AND b.assigned_driver_id=me FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  DELETE FROM app.ride_position_consents WHERE booking_id=p_booking AND driver_id=me AND session_id=p_session;
  IF NOT FOUND THEN RETURN false; END IF; -- Une demande tardive ne coupe pas un nouveau partage.
  DELETE FROM app.ride_positions WHERE booking_id=p_booking AND driver_id=me;
  RETURN true;
END $$;

-- Arrêt explicite authentifié depuis l'espace chauffeur, y compris via un ancien écran.
CREATE OR REPLACE FUNCTION app.ride_position_stop(p_booking uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id();
BEGIN
  PERFORM 1 FROM app.bookings b WHERE b.id=p_booking AND b.assigned_driver_id=me FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  DELETE FROM app.ride_position_consents WHERE booking_id=p_booking AND driver_id=me;
  DELETE FROM app.ride_positions WHERE booking_id=p_booking AND driver_id=me;
END $$;

CREATE OR REPLACE FUNCTION app.ride_position_cleanup() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
  IF NEW.status NOT IN ('en_route','arrived','on_board') OR NEW.assigned_driver_id IS DISTINCT FROM OLD.assigned_driver_id THEN
    DELETE FROM app.ride_position_consents WHERE booking_id=NEW.id;
    DELETE FROM app.ride_positions WHERE booking_id=NEW.id;
  END IF;
  RETURN NULL;
END $$;

-- Les anciennes positions sans consentement vérifiable ne sont plus affichées.
DELETE FROM app.ride_positions;
REVOKE EXECUTE ON FUNCTION app.ride_position_set(uuid,float8,float8) FROM PUBLIC,app_user;
REVOKE ALL ON FUNCTION app.ride_position_begin(uuid),app.ride_position_set_authorized(uuid,uuid,float8,float8),app.ride_position_stop_authorized(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.ride_position_begin(uuid),app.ride_position_set_authorized(uuid,uuid,float8,float8),app.ride_position_stop_authorized(uuid,uuid) TO app_user;
COMMIT;
