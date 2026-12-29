-- Adresses enregistrées par le passager : domicile, travail, et d'autres qu'il nomme lui-même.
-- Lui seul les lit et les retire. Ni un chauffeur, ni un administrateur, ni un partenaire n'y a accès.
BEGIN;

CREATE TABLE app.passenger_places (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL,
  kind       text NOT NULL CHECK (kind IN ('home', 'work', 'other')),
  name       text NOT NULL CHECK (name = btrim(name) AND char_length(name) BETWEEN 2 AND 30),
  label      text NOT NULL CHECK (label = btrim(label) AND char_length(label) BETWEEN 3 AND 300),
  lon        double precision NOT NULL CHECK (lon BETWEEN -180 AND 180),
  lat        double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  used_at    timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Un seul domicile et un seul travail ; deux adresses ne portent pas le même nom, sinon la voix hésiterait.
CREATE UNIQUE INDEX passenger_places_one_kind ON app.passenger_places (user_id, kind) WHERE kind <> 'other';
CREATE UNIQUE INDEX passenger_places_one_name ON app.passenger_places (user_id, lower(name));
CREATE INDEX ON app.passenger_places (used_at);
ALTER TABLE app.passenger_places ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.passenger_places TO app_user USING (user_id = app.current_user_id()) WITH CHECK (user_id = app.current_user_id());
REVOKE ALL ON app.passenger_places FROM PUBLIC, app_user;
GRANT SELECT, DELETE ON app.passenger_places TO app_user;
COMMENT ON TABLE app.passenger_places IS 'Adresses enregistrées par le passager. Privées. Effacées sur demande, ou après 3 ans sans usage.';

-- Domicile et travail se remplacent ; les autres s'ajoutent, 20 en tout.
CREATE FUNCTION app.save_my_place(p_kind text, p_name text, p_label text, p_lon double precision, p_lat double precision) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id(); done uuid; n text := btrim(regexp_replace(COALESCE(p_name, ''), '\s+', ' ', 'g'));
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Connexion nécessaire' USING ERRCODE = '42501'; END IF;
  IF p_kind IS NULL OR p_kind NOT IN ('home', 'work', 'other') THEN RAISE EXCEPTION 'Adresse à revoir' USING ERRCODE = '22023'; END IF;
  n := CASE p_kind WHEN 'home' THEN 'Domicile' WHEN 'work' THEN 'Travail' ELSE n END;
  IF p_kind = 'other' AND lower(n) IN ('domicile', 'travail') THEN RAISE EXCEPTION 'Nom déjà pris' USING ERRCODE = '23505'; END IF;
  -- Deux envois en même temps ne dépassent pas la limite.
  PERFORM pg_advisory_xact_lock(hashtextextended('passenger_places:' || me::text, 0));
  IF p_kind <> 'other' THEN
    UPDATE app.passenger_places SET label = btrim(p_label), lon = p_lon, lat = p_lat, used_at = now(), updated_at = now() WHERE user_id = me AND kind = p_kind RETURNING id INTO done;
    IF done IS NOT NULL THEN RETURN done; END IF;
  END IF;
  IF (SELECT count(*) FROM app.passenger_places WHERE user_id = me) >= 20 THEN RAISE EXCEPTION 'Limite atteinte' USING ERRCODE = '54000'; END IF;
  INSERT INTO app.passenger_places (user_id, kind, name, label, lon, lat) VALUES (me, p_kind, n, btrim(p_label), p_lon, p_lat) RETURNING id INTO done;
  RETURN done;
END $$;

-- Lecture pour réserver : note aussi que les adresses servent encore, une fois par mois au plus.
CREATE FUNCTION app.my_places() RETURNS TABLE (id uuid, kind text, name text, label text, lon double precision, lat double precision)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id();
BEGIN
  IF me IS NULL THEN RETURN; END IF;
  UPDATE app.passenger_places p SET used_at = now() WHERE p.user_id = me AND p.used_at < now() - interval '30 days';
  RETURN QUERY SELECT p.id, p.kind, p.name, p.label, p.lon, p.lat FROM app.passenger_places p WHERE p.user_id = me
    ORDER BY CASE p.kind WHEN 'home' THEN 0 WHEN 'work' THEN 1 ELSE 2 END, lower(p.name);
END $$;

-- Chaque soir, serveur seulement : adresses oubliées depuis 3 ans.
CREATE FUNCTION app.erase_old_places(p_now timestamptz DEFAULT now()) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE n int;
BEGIN
  DELETE FROM app.passenger_places WHERE used_at < p_now - interval '3 years';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION app.save_my_place(text, text, text, double precision, double precision), app.my_places(), app.erase_old_places(timestamptz) FROM PUBLIC, app_user;
GRANT EXECUTE ON FUNCTION app.save_my_place(text, text, text, double precision, double precision), app.my_places() TO app_user;

COMMIT;
