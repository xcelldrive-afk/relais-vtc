-- Relais VTC — migration 0017 : absences du chauffeur (congés, indisponibilités).
-- Pendant une absence, la page de réservation publique refuse les demandes ; l'agenda les montre.
-- Le chauffeur peut toujours créer lui-même une course sur ces dates (c'est lui qui décide).

BEGIN;

CREATE TABLE app.unavailabilities (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id  uuid NOT NULL REFERENCES app.drivers(id) ON DELETE CASCADE,
  starts_at  timestamptz NOT NULL,
  ends_at    timestamptz NOT NULL,
  label      text CHECK (label IS NULL OR length(label) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at AND ends_at - starts_at <= interval '93 days')
);
CREATE INDEX ON app.unavailabilities (driver_id, ends_at);

ALTER TABLE app.unavailabilities ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.unavailabilities FOR ALL TO app_user
  USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
GRANT SELECT, INSERT, DELETE ON app.unavailabilities TO app_user;

-- Page publique : le chauffeur est-il absent à cette heure ? (serveur seulement, ne dit rien du motif)
CREATE OR REPLACE FUNCTION app.public_driver_unavailable(p_slug text, p_at timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.unavailabilities u JOIN app.drivers d ON d.id = u.driver_id
    WHERE d.slug = lower(p_slug) AND u.starts_at <= p_at AND p_at < u.ends_at)
$$;
REVOKE ALL ON FUNCTION app.public_driver_unavailable(text, timestamptz) FROM PUBLIC;

COMMIT;
