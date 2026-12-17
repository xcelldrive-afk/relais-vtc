-- Relais VTC — migration 0021 : collègues récents (partage en un geste).
-- Les chauffeurs vérifiés avec qui le chauffeur connecté a déjà fait affaire : il leur a confié une course
-- qu'ils ont prise, ou il a pris une de leurs courses. Les plus récents d'abord, 6 au plus.

BEGIN;

CREATE OR REPLACE FUNCTION app.recent_colleagues()
RETURNS TABLE (id uuid, display_name text, company_name text, city text, rides bigint, last_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  WITH me AS (SELECT app.current_user_id() AS uid),
  links AS (
    SELECT s.accepted_by AS other, s.responded_at AS at FROM app.shares s, me
     WHERE s.from_driver_id = me.uid AND s.status = 'accepted' AND s.accepted_by IS NOT NULL
    UNION ALL
    SELECT s.from_driver_id, s.responded_at FROM app.shares s, me
     WHERE s.accepted_by = me.uid AND s.status = 'accepted'
  )
  SELECT d.id, p.display_name, d.company_name, d.city, count(*) AS rides, max(l.at) AS last_at
  FROM links l JOIN app.drivers d ON d.id = l.other JOIN app.profiles p ON p.id = d.id, me
  WHERE app.is_verified_driver(me.uid) AND d.status = 'verified' AND d.id <> me.uid
  GROUP BY d.id, p.display_name, d.company_name, d.city
  ORDER BY max(l.at) DESC NULLS LAST
  LIMIT 6
$$;

REVOKE ALL ON FUNCTION app.recent_colleagues() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.recent_colleagues() TO app_user;

COMMIT;
