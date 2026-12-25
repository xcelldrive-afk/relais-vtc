-- Annuaire par département et par grande ville : le chauffeur choisit où il apparaît.
-- Déclaration volontaire, sans géolocalisation. Un département et six villes au plus.
BEGIN;

CREATE TABLE app.driver_territories (
  driver_id  uuid PRIMARY KEY REFERENCES app.drivers(id) ON DELETE CASCADE,
  department text CHECK (department ~ '^(0[1-9]|1[0-9]|2[1-9]|2A|2B|[3-8][0-9]|9[0-5])$'),
  cities     text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (cardinality(cities) <= 6 AND array_position(cities, NULL) IS NULL
         AND (cardinality(cities) = 0 OR array_to_string(cities, '/') ~ '^[a-z0-9]+(-[a-z0-9]+)*(/[a-z0-9]+(-[a-z0-9]+)*)*$'))
);
COMMENT ON TABLE app.driver_territories IS 'Où le chauffeur apparaît dans l''annuaire public, en plus de sa ville. Liste des villes : packages/shared/src/territories.ts.';
ALTER TABLE app.driver_territories ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON app.driver_territories TO app_user
  USING (driver_id = app.current_user_id()) WITH CHECK (driver_id = app.current_user_id());
GRANT SELECT, INSERT, UPDATE ON app.driver_territories TO app_user;

-- Mêmes chauffeurs qu'avant (vérifiés, listés, avec ville et tarifs), avec leur département et leurs villes. Serveur seulement.
DROP FUNCTION app.public_directory();
CREATE FUNCTION app.public_directory()
RETURNS TABLE (slug text, company_name text, city text, vehicle_label text, vehicle_category app.vehicle_cat, seats smallint,
               minimum_cents integer, since timestamptz, vehicle_photo text, department text, cities text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.slug, d.company_name, btrim(d.city), v.make || ' ' || v.model, v.category, v.seats, t.minimum_cents, d.created_at, v.photo_keys[1],
         dt.department, coalesce(dt.cities, '{}')
  FROM app.drivers d
  JOIN app.driver_tariffs t ON t.driver_id = d.id
  LEFT JOIN app.driver_territories dt ON dt.driver_id = d.id
  LEFT JOIN LATERAL (SELECT make, model, category, seats, photo_keys FROM app.vehicles WHERE driver_id = d.id AND is_active ORDER BY created_at LIMIT 1) v ON true
  WHERE d.status = 'verified' AND d.listed AND d.city IS NOT NULL AND btrim(d.city) <> ''
  ORDER BY btrim(d.city), d.company_name
  LIMIT 5000
$$;
REVOKE ALL ON FUNCTION app.public_directory() FROM PUBLIC;

COMMIT;
