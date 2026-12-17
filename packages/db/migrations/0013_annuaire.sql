-- Relais VTC — migration 0013 : annuaire public des chauffeurs.
-- Le chauffeur choisit d'y figurer (oui par défaut). Aucune note, aucun avis, ni téléphone ni adresse.

BEGIN;

ALTER TABLE app.drivers ADD COLUMN listed boolean NOT NULL DEFAULT true;
GRANT UPDATE (listed) ON app.drivers TO app_user;
-- Le lien public ne change plus que par XCELL (app.admin_set_driver_slug), qui garde la redirection de l'ancien.
REVOKE UPDATE (slug) ON app.drivers FROM app_user;

-- Chauffeurs réservables en ligne : vérifiés, listés, avec une ville et une grille de prix (serveur seulement).
CREATE OR REPLACE FUNCTION app.public_directory()
RETURNS TABLE (slug text, company_name text, city text, vehicle_label text, vehicle_category app.vehicle_cat, seats smallint,
               minimum_cents integer, since timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.slug, d.company_name, btrim(d.city), v.make || ' ' || v.model, v.category, v.seats, t.minimum_cents, d.created_at
  FROM app.drivers d
  JOIN app.driver_tariffs t ON t.driver_id = d.id
  LEFT JOIN LATERAL (SELECT make, model, category, seats FROM app.vehicles WHERE driver_id = d.id AND is_active ORDER BY created_at LIMIT 1) v ON true
  WHERE d.status = 'verified' AND d.listed AND d.city IS NOT NULL AND btrim(d.city) <> ''
  ORDER BY btrim(d.city), d.company_name
  LIMIT 5000
$$;

REVOKE ALL ON FUNCTION app.public_directory() FROM PUBLIC;

COMMIT;
