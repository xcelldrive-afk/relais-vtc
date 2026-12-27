-- Majorations de la grille d'un chauffeur : nuit (plage horaire) et dimanches et jours fériés, en pourcentage du prix de la course.
-- Aucune par défaut : les prix ne changent pas. Le calcul est dans @relais/shared, le prix accepté reste figé dans price_versions.
-- Le numéro 0111 est réservé par une autre demande (préférence WhatsApp).
BEGIN;

ALTER TABLE app.driver_tariffs
  ADD COLUMN night_pct smallint NOT NULL DEFAULT 0 CHECK (night_pct BETWEEN 0 AND 100),
  ADD COLUMN night_from smallint NOT NULL DEFAULT 20 CHECK (night_from BETWEEN 0 AND 23),
  ADD COLUMN night_to smallint NOT NULL DEFAULT 7 CHECK (night_to BETWEEN 0 AND 23),
  ADD COLUMN sunday_pct smallint NOT NULL DEFAULT 0 CHECK (sunday_pct BETWEEN 0 AND 100),
  ADD CONSTRAINT driver_tariffs_night_range CHECK (night_from <> night_to);

CREATE OR REPLACE FUNCTION app.public_driver(p_slug text)
RETURNS TABLE (id uuid, slug text, company_name text, city text, vehicle_label text, vehicle_category app.vehicle_cat, seats smallint,
               tariff jsonb, options jsonb, vehicle_photo text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = app, pg_temp AS $$
  SELECT d.id, d.slug, d.company_name, d.city,
         v.make || ' ' || v.model, v.category, v.seats,
         jsonb_build_object('baseCents', t.base_cents, 'perKmCents', t.per_km_cents, 'perMinCents', t.per_min_cents, 'minimumCents', t.minimum_cents,
           'surcharge', jsonb_build_object('nightPct', t.night_pct, 'nightFrom', t.night_from, 'nightTo', t.night_to, 'sundayPct', t.sunday_pct)),
         COALESCE((SELECT jsonb_object_agg(o.kind, o.price_cents) FROM app.driver_options o WHERE o.driver_id = d.id AND o.available), '{}'::jsonb),
         v.photo_keys[1]
  FROM app.drivers d
  JOIN app.driver_tariffs t ON t.driver_id = d.id
  LEFT JOIN LATERAL (SELECT make, model, category, seats, photo_keys FROM app.vehicles WHERE driver_id = d.id AND is_active ORDER BY created_at LIMIT 1) v ON true
  WHERE d.slug = lower(p_slug) AND d.status = 'verified'
$$;

COMMIT;
