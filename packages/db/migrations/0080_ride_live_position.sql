-- Position du chauffeur visible par le client, uniquement pendant la course.
-- Une seule position par course (la dernière), jamais d'historique ; effacée dès que la course se termine.
BEGIN;
CREATE TABLE app.ride_positions (
  booking_id  uuid PRIMARY KEY REFERENCES app.bookings(id) ON DELETE CASCADE,
  driver_id   uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  lat         float8 NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lon         float8 NOT NULL CHECK (lon BETWEEN -180 AND 180),
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ride_positions_recorded ON app.ride_positions (recorded_at);
CREATE INDEX ride_positions_driver ON app.ride_positions (driver_id);
-- Aucune politique ni droit direct : tout passe par les fonctions ci-dessous.
ALTER TABLE app.ride_positions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.ride_positions FROM PUBLIC, app_user;

-- Le chauffeur qui roule envoie sa position (action volontaire). Faux si la course n'est plus en cours.
CREATE FUNCTION app.ride_position_set(p_booking uuid, p_lat float8, p_lon float8) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id();
BEGIN
  -- Le verrou évite qu'une position arrive juste après la fin de la course.
  PERFORM 1 FROM app.bookings b
   WHERE b.id = p_booking AND b.assigned_driver_id = me AND b.status IN ('en_route', 'arrived', 'on_board') FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO app.ride_positions (booking_id, driver_id, lat, lon) VALUES (p_booking, me, p_lat, p_lon)
  ON CONFLICT (booking_id) DO UPDATE SET driver_id = me, lat = EXCLUDED.lat, lon = EXCLUDED.lon, recorded_at = now();
  DELETE FROM app.ride_positions WHERE recorded_at < now() - interval '1 hour';
  RETURN true;
END $$;

CREATE FUNCTION app.ride_position_stop(p_booking uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  DELETE FROM app.ride_positions WHERE booking_id = p_booking AND driver_id = app.current_user_id()
$$;

CREATE FUNCTION app.ride_position_cleanup() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  IF NEW.status NOT IN ('en_route', 'arrived', 'on_board') OR NEW.assigned_driver_id IS DISTINCT FROM OLD.assigned_driver_id THEN
    DELETE FROM app.ride_positions WHERE booking_id = NEW.id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER bookings_position_cleanup AFTER UPDATE OF status, assigned_driver_id ON app.bookings
  FOR EACH ROW EXECUTE FUNCTION app.ride_position_cleanup();

-- Serveur seulement, avec le jeton de suivi. Position absente si elle a plus de 5 minutes ou hors course.
CREATE FUNCTION app.public_ride_live(p_token text)
RETURNS TABLE (status app.booking_status, pickup_lat float8, pickup_lon float8, dropoff_lat float8, dropoff_lon float8,
               lat float8, lon float8, recorded_at timestamptz, vehicle_photo text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.status,
         public.ST_Y(b.pickup_point::public.geometry), public.ST_X(b.pickup_point::public.geometry),
         public.ST_Y(b.dropoff_point::public.geometry), public.ST_X(b.dropoff_point::public.geometry),
         r.lat, r.lon, r.recorded_at,
         (SELECT v.photo_keys[1] FROM app.vehicles v
           WHERE v.driver_id = COALESCE(b.assigned_driver_id, b.owner_driver_id) AND v.is_active ORDER BY v.created_at LIMIT 1)
  FROM app.bookings b
  LEFT JOIN app.ride_positions r ON r.booking_id = b.id AND r.driver_id = b.assigned_driver_id
        AND b.status IN ('en_route', 'arrived', 'on_board') AND r.recorded_at > now() - interval '5 minutes'
  WHERE b.tracking_token = p_token
$$;

REVOKE ALL ON FUNCTION app.ride_position_set(uuid, float8, float8), app.ride_position_stop(uuid),
  app.ride_position_cleanup(), app.public_ride_live(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.ride_position_set(uuid, float8, float8), app.ride_position_stop(uuid) TO app_user;
COMMIT;
