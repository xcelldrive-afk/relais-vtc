-- Relais VTC — migration 0014 : photo principale du véhicule sur la page publique et dans l'annuaire.
-- La photo est dans le stockage Neon (seau privé) ; seule sa clé passe ici, le serveur signe une adresse de courte durée.

BEGIN;

-- Le type de retour change : on recrée les deux fonctions.
DROP FUNCTION app.public_driver(text);
CREATE FUNCTION app.public_driver(p_slug text)
RETURNS TABLE (id uuid, slug text, company_name text, city text, vehicle_label text, vehicle_category app.vehicle_cat, seats smallint,
               tariff jsonb, options jsonb, vehicle_photo text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.id, d.slug, d.company_name, d.city,
         v.make || ' ' || v.model, v.category, v.seats,
         jsonb_build_object('baseCents', t.base_cents, 'perKmCents', t.per_km_cents, 'perMinCents', t.per_min_cents, 'minimumCents', t.minimum_cents),
         COALESCE((SELECT jsonb_object_agg(o.kind, o.price_cents) FROM app.driver_options o WHERE o.driver_id = d.id AND o.available), '{}'::jsonb),
         v.photo_keys[1]
  FROM app.drivers d
  JOIN app.driver_tariffs t ON t.driver_id = d.id
  LEFT JOIN LATERAL (SELECT make, model, category, seats, photo_keys FROM app.vehicles WHERE driver_id = d.id AND is_active ORDER BY created_at LIMIT 1) v ON true
  WHERE d.slug = lower(p_slug) AND d.status = 'verified'
$$;

DROP FUNCTION app.public_directory();
CREATE FUNCTION app.public_directory()
RETURNS TABLE (slug text, company_name text, city text, vehicle_label text, vehicle_category app.vehicle_cat, seats smallint,
               minimum_cents integer, since timestamptz, vehicle_photo text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.slug, d.company_name, btrim(d.city), v.make || ' ' || v.model, v.category, v.seats, t.minimum_cents, d.created_at, v.photo_keys[1]
  FROM app.drivers d
  JOIN app.driver_tariffs t ON t.driver_id = d.id
  LEFT JOIN LATERAL (SELECT make, model, category, seats, photo_keys FROM app.vehicles WHERE driver_id = d.id AND is_active ORDER BY created_at LIMIT 1) v ON true
  WHERE d.status = 'verified' AND d.listed AND d.city IS NOT NULL AND btrim(d.city) <> ''
  ORDER BY btrim(d.city), d.company_name
  LIMIT 5000
$$;

-- Au plus 6 photos par véhicule, clés rangées par chauffeur.
ALTER TABLE app.vehicles ADD CONSTRAINT vehicles_photo_keys_max CHECK (cardinality(photo_keys) <= 6);

REVOKE ALL ON FUNCTION app.public_driver(text), app.public_directory() FROM PUBLIC;

COMMIT;
