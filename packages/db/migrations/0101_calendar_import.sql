-- Agenda personnel du chauffeur (Google, Apple, Outlook) : ses rendez-vous privés évitent les doubles réservations.
-- Seules les heures occupées sont gardées : ni titre, ni lieu, ni participant. L'adresse secrète est chiffrée par le serveur avant d'arriver ici.
BEGIN;

CREATE TABLE app.calendar_imports (
  driver_id    uuid PRIMARY KEY REFERENCES app.drivers(id) ON DELETE CASCADE,
  source       text NOT NULL CHECK (source IN ('google', 'apple', 'outlook')),
  sealed_url   text NOT NULL CHECK (char_length(sealed_url) BETWEEN 40 AND 4000),
  block_online boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  checked_at   timestamptz,
  read_at      timestamptz,
  failures     smallint NOT NULL DEFAULT 0
);
CREATE TABLE app.calendar_busy (
  driver_id uuid NOT NULL REFERENCES app.calendar_imports(driver_id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at   timestamptz NOT NULL,
  PRIMARY KEY (driver_id, starts_at),
  CHECK (ends_at > starts_at)
);
ALTER TABLE app.calendar_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.calendar_busy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app.calendar_imports, app.calendar_busy FROM PUBLIC, app_user;

-- 1. Chauffeur : son réglage et ses heures occupées, jamais l'adresse.
CREATE FUNCTION app.my_calendar_import() RETURNS TABLE (source text, block_online boolean, read_at timestamptz, failures smallint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT i.source, i.block_online, i.read_at, i.failures FROM app.calendar_imports i WHERE i.driver_id = app.current_user_id()
$$;
CREATE FUNCTION app.my_calendar_busy(p_from timestamptz, p_to timestamptz) RETURNS TABLE (starts_at timestamptz, ends_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT b.starts_at, b.ends_at FROM app.calendar_busy b
  WHERE b.driver_id = app.current_user_id() AND b.starts_at < p_to AND b.ends_at > p_from ORDER BY b.starts_at LIMIT 200
$$;
CREATE FUNCTION app.set_calendar_import(p_source text, p_sealed text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
DECLARE me uuid := app.current_user_id();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM app.drivers d WHERE d.id = me) THEN RAISE EXCEPTION 'Réservé aux chauffeurs' USING ERRCODE = '42501'; END IF;
  DELETE FROM app.calendar_busy b WHERE b.driver_id = me;
  INSERT INTO app.calendar_imports (driver_id, source, sealed_url) VALUES (me, p_source, p_sealed)
  ON CONFLICT (driver_id) DO UPDATE SET source = EXCLUDED.source, sealed_url = EXCLUDED.sealed_url, created_at = now(), checked_at = NULL, read_at = NULL, failures = 0;
END $$;
CREATE FUNCTION app.remove_calendar_import() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  DELETE FROM app.calendar_imports i WHERE i.driver_id = app.current_user_id()
$$;
CREATE FUNCTION app.set_calendar_block(p_on boolean) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  UPDATE app.calendar_imports i SET block_online = COALESCE(p_on, false) WHERE i.driver_id = app.current_user_id()
$$;

-- 2. Serveur seulement : agendas à relire (15 min, puis de plus en plus espacé en cas d'échec, 16 h au plus), puis résultat.
CREATE FUNCTION app.claim_calendar_imports(p_driver uuid DEFAULT NULL, p_limit int DEFAULT 5) RETURNS TABLE (driver_id uuid, sealed_url text)
LANGUAGE sql SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH picked AS (
    SELECT i.driver_id FROM app.calendar_imports i
    WHERE (p_driver IS NULL OR i.driver_id = p_driver)
      AND (i.checked_at IS NULL OR i.checked_at < now() - interval '15 minutes' * power(2, least(i.failures, 6)))
    ORDER BY i.checked_at NULLS FIRST LIMIT least(greatest(p_limit, 1), 20) FOR UPDATE SKIP LOCKED
  )
  UPDATE app.calendar_imports i SET checked_at = now() FROM picked WHERE i.driver_id = picked.driver_id RETURNING i.driver_id, i.sealed_url
$$;
-- p_busy NULL : lecture impossible, les heures déjà connues restent. p_sealed : ignore un résultat arrivé après un changement d'agenda.
CREATE FUNCTION app.store_calendar_busy(p_driver uuid, p_sealed text, p_busy jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = app, pg_temp AS $$
BEGIN
  PERFORM 1 FROM app.calendar_imports i WHERE i.driver_id = p_driver AND i.sealed_url = p_sealed FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p_busy IS NULL THEN
    UPDATE app.calendar_imports i SET failures = least(i.failures + 1, 1000) WHERE i.driver_id = p_driver;
    RETURN true;
  END IF;
  DELETE FROM app.calendar_busy b WHERE b.driver_id = p_driver;
  INSERT INTO app.calendar_busy (driver_id, starts_at, ends_at)
  SELECT p_driver, s.a, max(s.b) FROM (SELECT (e->>0)::timestamptz AS a, (e->>1)::timestamptz AS b FROM jsonb_array_elements(p_busy) e LIMIT 1000) s WHERE s.b > s.a GROUP BY s.a;
  UPDATE app.calendar_imports i SET failures = 0, read_at = now() WHERE i.driver_id = p_driver;
  RETURN true;
END $$;

-- 3. Page publique : absence déclarée, ou rendez-vous privé dans l'heure qui suit si le chauffeur l'a choisi.
CREATE OR REPLACE FUNCTION app.public_driver_unavailable(p_slug text, p_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.unavailabilities u JOIN app.drivers d ON d.id = u.driver_id
    WHERE d.slug = lower(p_slug) AND u.starts_at <= p_at AND p_at < u.ends_at)
  OR EXISTS (
    SELECT 1 FROM app.calendar_busy b JOIN app.calendar_imports i ON i.driver_id = b.driver_id AND i.block_online JOIN app.drivers d ON d.id = b.driver_id
    WHERE d.slug = lower(p_slug) AND b.starts_at < p_at + interval '1 hour' AND p_at < b.ends_at)
$$;

REVOKE ALL ON FUNCTION app.claim_calendar_imports(uuid, int), app.store_calendar_busy(uuid, text, jsonb), app.public_driver_unavailable(text, timestamptz) FROM PUBLIC, app_user;
REVOKE ALL ON FUNCTION app.my_calendar_import(), app.my_calendar_busy(timestamptz, timestamptz), app.set_calendar_import(text, text), app.remove_calendar_import(), app.set_calendar_block(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.my_calendar_import(), app.my_calendar_busy(timestamptz, timestamptz), app.set_calendar_import(text, text), app.remove_calendar_import(), app.set_calendar_block(boolean) TO app_user;

COMMIT;
