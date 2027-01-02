-- Une disponibilité volontaire, indépendante du suivi d'une course.
BEGIN;
CREATE TABLE app.driver_gps_presence (
  driver_id uuid PRIMARY KEY REFERENCES app.drivers(id) ON DELETE CASCADE,
  session_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  lat float8, lon float8, accuracy float8, captured_at timestamptz,
  CHECK ((lat IS NULL AND lon IS NULL AND accuracy IS NULL AND captured_at IS NULL) OR
    (lat IS NOT NULL AND lat BETWEEN -90 AND 90 AND lon IS NOT NULL AND lon BETWEEN -180 AND 180
     AND accuracy IS NOT NULL AND accuracy BETWEEN 0 AND 150 AND captured_at IS NOT NULL))
);
ALTER TABLE app.driver_gps_presence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.driver_gps_presence FROM PUBLIC, app_user;

CREATE FUNCTION app.driver_gps_begin() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); sid uuid:=gen_random_uuid();
BEGIN
  PERFORM 1 FROM app.drivers WHERE id=me AND status='verified' AND xcell_rides FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO app.driver_gps_presence(driver_id,session_id,expires_at) VALUES(me,sid,clock_timestamp()+interval '8 hours')
  ON CONFLICT(driver_id) DO UPDATE SET session_id=sid,expires_at=EXCLUDED.expires_at,lat=NULL,lon=NULL,accuracy=NULL,captured_at=NULL;
  RETURN sid;
END $$;

CREATE FUNCTION app.driver_gps_set(p_session uuid,p_lat float8,p_lon float8,p_accuracy float8,p_at timestamptz) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
DECLARE me uuid:=app.current_user_id(); t timestamptz:=clock_timestamp();
BEGIN
  IF p_lat IS NULL OR NOT p_lat BETWEEN -90 AND 90 OR p_lon IS NULL OR NOT p_lon BETWEEN -180 AND 180 OR p_accuracy IS NULL OR NOT p_accuracy BETWEEN 0 AND 150
    OR p_at IS NULL OR p_at<t-interval '60 seconds' OR p_at>t THEN RETURN false; END IF;
  PERFORM 1 FROM app.drivers WHERE id=me AND status='verified' AND xcell_rides FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE app.driver_gps_presence SET lat=p_lat,lon=p_lon,accuracy=p_accuracy,captured_at=p_at
  WHERE driver_id=me AND session_id=p_session AND expires_at>t AND (captured_at IS NULL OR captured_at<p_at);
  RETURN FOUND;
END $$;

-- La révocation n'est autorisée que pour sa propre session. Une requête tardive ne la réactive pas.
CREATE FUNCTION app.driver_gps_stop(p_session uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
  DELETE FROM app.driver_gps_presence WHERE driver_id=app.current_user_id() AND session_id=p_session;
  RETURN FOUND;
END $$;

-- Le serveur doit explicitement fournir une liste de chauffeurs candidats. Aucun accès client ou public.
CREATE FUNCTION app.driver_gps_candidates(p_slugs text[]) RETURNS TABLE(slug text,lat float8,lon float8,accuracy float8,captured_at timestamptz)
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=app,pg_temp AS $$
  SELECT d.slug,p.lat,p.lon,p.accuracy,p.captured_at FROM app.driver_gps_presence p JOIN app.drivers d ON d.id=p.driver_id
  WHERE d.status='verified' AND d.xcell_rides AND d.slug=ANY(p_slugs)
    AND p.expires_at>clock_timestamp() AND p.captured_at BETWEEN clock_timestamp()-interval '60 seconds' AND clock_timestamp()
$$;

CREATE FUNCTION app.driver_gps_cleanup() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=app,pg_temp AS $$
  DELETE FROM app.driver_gps_presence WHERE expires_at<=clock_timestamp();
  UPDATE app.driver_gps_presence SET lat=NULL,lon=NULL,accuracy=NULL,captured_at=NULL WHERE captured_at<clock_timestamp()-interval '60 seconds';
$$;

-- Retrait du réseau ou suspension : suppression du consentement et de la position.
CREATE FUNCTION app.driver_gps_revoke_on_status() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=app,pg_temp AS $$
BEGIN
  IF NEW.status<>'verified' OR NOT NEW.xcell_rides THEN DELETE FROM app.driver_gps_presence WHERE driver_id=NEW.id; END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER driver_gps_revoke_status AFTER UPDATE OF status,xcell_rides ON app.drivers FOR EACH ROW EXECUTE FUNCTION app.driver_gps_revoke_on_status();

REVOKE ALL ON FUNCTION app.driver_gps_begin(),app.driver_gps_set(uuid,float8,float8,float8,timestamptz),app.driver_gps_stop(uuid),app.driver_gps_candidates(text[]),app.driver_gps_cleanup(),app.driver_gps_revoke_on_status() FROM PUBLIC,app_user;
GRANT EXECUTE ON FUNCTION app.driver_gps_begin(),app.driver_gps_set(uuid,float8,float8,float8,timestamptz),app.driver_gps_stop(uuid) TO app_user;
COMMIT;
